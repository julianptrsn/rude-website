<?php
// Nimmt Online-Bestellungen von der Website an und schickt sie per E-Mail an den Laden.
// Klappt der Versand nicht, antwortet das Skript mit ok:false und die Seite bietet den
// Versand über das eigene E-Mail-Programm an.

const EMPFAENGER = 'info@broetchen-service-rude.de';
const ABSENDER   = 'info@broetchen-service-rude.de';
const MAX_PRO_10_MIN = 5;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function antwort($ok, $code = 200) {
    http_response_code($code);
    echo json_encode(['ok' => $ok]);
    exit;
}

function einzeilig($s, $max) {
    $s = preg_replace('/[\r\n\t]+/', ' ', (string)$s);
    return trim(mb_substr($s, 0, $max));
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') antwort(false, 405);

$roh = file_get_contents('php://input');
if ($roh === false || strlen($roh) > 150000) antwort(false, 413);
$d = json_decode($roh, true);
if (!is_array($d)) antwort(false, 400);

$text    = trim(mb_substr((string)($d['text'] ?? ''), 0, 15000));
$betreff = einzeilig($d['betreff'] ?? 'Vorbestellung', 150);
$name    = einzeilig($d['name'] ?? '', 100);
$mail    = einzeilig($d['mail'] ?? '', 150);
$tel     = einzeilig($d['tel'] ?? '', 40);
$zeit    = (int)($d['t'] ?? 0);

if ($text === '' || $name === '' || !filter_var($mail, FILTER_VALIDATE_EMAIL)) antwort(false, 422);
// Schutz vor Bots: echte Bestellungen brauchen mehr als ein paar Sekunden
if ($zeit < 4000) antwort(false, 422);

// Einfache Bremse gegen Massenversand pro IP
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unbekannt';
$sperre = sys_get_temp_dir() . '/rude-bestellung-' . md5($ip);
$jetzt = time();
$liste = [];
if (is_file($sperre)) {
    $liste = array_filter(array_map('intval', explode(',', (string)file_get_contents($sperre))), function ($t) use ($jetzt) { return $t > $jetzt - 600; });
}
if (count($liste) >= MAX_PRO_10_MIN) antwort(false, 429);
$liste[] = $jetzt;
@file_put_contents($sperre, implode(',', $liste));

date_default_timezone_set('Europe/Berlin');
$inhalt = $text . "\n\n--\nOnline-Bestellung über broetchen-service-rude.de, " . date('d.m.Y, H:i') . " Uhr\n";
$inhalt .= "Antworten geht direkt an: " . $name . " <" . $mail . ">" . ($tel !== '' ? ", Tel. " . $tel : '') . "\n";

// PDF mit der Bestellung als Tabelle (klappt das nicht, geht die Mail trotzdem raus)
$pdf = null; $pdfName = 'Bestellung.pdf';
if (is_array($d['bestellung'] ?? null)) {
    try {
        require_once __DIR__ . '/lib/bestell-pdf.php';
        $pdf = rude_bestell_pdf($d['bestellung'], date('d.m.Y, H:i') . ' Uhr');
        $teil = preg_replace('/[^A-Za-z0-9]+/', '-', iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $name . ' ' . date('Y-m-d-Hi')));
        $pdfName = 'Bestellung-' . trim($teil, '-') . '.pdf';
    } catch (Throwable $e) {
        $pdf = null;
    }
}

function rude_mail($an, $betreff, $text, $antwortName, $antwortMail, $pdf, $pdfName, $absenderName) {
    $kopf = [
        'From: =?UTF-8?B?' . base64_encode($absenderName) . '?= <' . ABSENDER . '>',
        'Reply-To: =?UTF-8?B?' . base64_encode($antwortName) . '?= <' . $antwortMail . '>',
        'MIME-Version: 1.0',
        'X-Mailer: rude-website',
    ];
    if ($pdf) {
        $grenze = 'rude-' . bin2hex(random_bytes(12));
        $kopf[] = 'Content-Type: multipart/mixed; boundary="' . $grenze . '"';
        $koerper = "--$grenze\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($text))
            . "--$grenze\r\nContent-Type: application/pdf; name=\"$pdfName\"\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename=\"$pdfName\"\r\n\r\n"
            . chunk_split(base64_encode($pdf))
            . "--$grenze--\r\n";
    } else {
        $kopf[] = 'Content-Type: text/plain; charset=UTF-8';
        $kopf[] = 'Content-Transfer-Encoding: 8bit';
        $koerper = $text;
    }
    return @mail($an, '=?UTF-8?B?' . base64_encode($betreff) . '?=', $koerper, implode("\r\n", $kopf), '-f' . ABSENDER);
}

// 1) Bestellung an den Laden
$ok = rude_mail(EMPFAENGER, $betreff, ($pdf ? "Die Bestellung steht übersichtlich als Tabelle im angehängten PDF.\n\n" : '') . $inhalt,
    $name, $mail, $pdf, $pdfName, 'Website Brötchenservice Rude');

// 2) Eingangsbestätigung an den Kunden (höchstens 3 pro Adresse und Tag)
if ($ok && is_array($d['bestellung'] ?? null)) {
    try {
        $sperreK = sys_get_temp_dir() . '/rude-kunde-' . md5(strtolower($mail));
        $listeK = [];
        if (is_file($sperreK)) {
            $listeK = array_filter(array_map('intval', explode(',', (string)file_get_contents($sperreK))), function ($t) use ($jetzt) { return $t > $jetzt - 86400; });
        }
        if (count($listeK) < 3) {
            $listeK[] = $jetzt;
            @file_put_contents($sperreK, implode(',', $listeK));
            $b = $d['bestellung'];
            $z = function ($v, $max = 200) { return trim(mb_substr(preg_replace('/\s+/u', ' ', (string)$v), 0, $max)); };
            $eu = function ($v) { return number_format((float)$v, 2, ',', '.') . ' €'; };
            $zeilenK = []; $summeK = max(0, min(100, (float)($b['liefer'] ?? 0)));
            foreach (array_slice(is_array($b['posten'] ?? null) ? $b['posten'] : [], 0, 300) as $p) {
                if (!is_array($p) || (int)($p['menge'] ?? 0) < 1) continue;
                $summeK += min(999, (int)$p['menge']) * max(0, min(1000, (float)($p['einzel'] ?? 0)));
                $teile = array_filter([$z($p['sorte'] ?? '', 40), $z($p['wuensche'] ?? '', 120)]);
                $zeilenK[] = '• ' . (int)$p['menge'] . '× ' . $z($p['artikel'] ?? '', 120)
                    . (($p['typ'] ?? '') === 'Mittagstisch' && $z($p['info'] ?? '') !== '' && $z($p['info']) !== 'Extra' ? ' (Mittagstisch ' . $z($p['info'], 160) . ')' : '')
                    . ($teile ? ' – ' . implode(', ', $teile) : '');
            }
            $textK = "Moin " . $name . ",\n\n"
                . "danke für deine Vorbestellung! Sie ist bei uns angekommen. Wir schauen sie uns an und melden uns kurz mit der Bestätigung.\n\n"
                . $z($b['art'] ?? 'Abholung', 60) . ': ' . $z($b['termin'] ?? '', 80) . "\n"
                . ($z($b['adresse'] ?? '') !== '' ? 'Lieferadresse: ' . $z($b['adresse']) . "\n" : '')
                . ($z($b['firma'] ?? '') !== '' ? 'Firma: ' . $z($b['firma']) . "\n" : '')
                . ($z($b['rechnung'] ?? '', 300) !== '' ? 'Rechnungsanschrift: ' . $z($b['rechnung'], 300) . "\n" : '')
                . ($z($b['steuer'] ?? '', 40) !== '' ? 'USt-IdNr./Steuernummer: ' . $z($b['steuer'], 40) . "\n" : '')
                . 'Summe ca.: ' . $eu($summeK) . "\n\n"
                . "Deine Bestellung:\n" . implode("\n", $zeilenK) . "\n"
                . ($z($b['verpackung'] ?? '') !== '' ? "\nVerpackung: " . $z($b['verpackung']) . "\n" : '')
                . ($pdf ? "\nAlle Positionen findest du auch im angehängten PDF.\n" : '')
                . "\nDu möchtest etwas ändern? Antworte einfach auf diese E-Mail oder ruf uns an: 0461 96582 (Mo–Fr ab 4 Uhr).\n\n"
                . "Viele Grüße\ndein Team vom Brötchenservice Rude\n\nBrötchenservice Rude · Rude 36 · 24941 Flensburg\nbroetchen-service-rude.de\n";
            $pdfK = null;
            try { $pdfK = rude_bestell_pdf($b, date('d.m.Y, H:i') . ' Uhr', true); } catch (Throwable $e) { $pdfK = null; }
            rude_mail($mail, 'Deine Vorbestellung bei Brötchenservice Rude – ' . $z($b['termin'] ?? '', 80), $textK,
                'Brötchenservice Rude', ABSENDER, $pdfK, 'Vorbestellung-Broetchenservice-Rude.pdf', 'Brötchenservice Rude');
        }
    } catch (Throwable $e) {
        // Bestätigung ist ein Extra – die Bestellung ist trotzdem angekommen
    }
}

antwort((bool)$ok, $ok ? 200 : 500);
