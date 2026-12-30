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
if ($roh === false || strlen($roh) > 20000) antwort(false, 413);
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

$kopfzeilen = implode("\r\n", [
    'From: =?UTF-8?B?' . base64_encode('Website Brötchenservice Rude') . '?= <' . ABSENDER . '>',
    'Reply-To: =?UTF-8?B?' . base64_encode($name) . '?= <' . $mail . '>',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    'X-Mailer: rude-website',
]);

$ok = @mail(EMPFAENGER, '=?UTF-8?B?' . base64_encode($betreff) . '?=', $inhalt, $kopfzeilen, '-f' . ABSENDER);

antwort((bool)$ok, $ok ? 200 : 500);
