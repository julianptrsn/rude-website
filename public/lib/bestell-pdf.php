<?php
// Baut aus einer Online-Bestellung ein übersichtliches A4-PDF (Tabelle + Küchen-Übersicht).
require_once __DIR__ . '/fpdf/fpdf.php';

function rude_t($s) {
    $s = str_replace(["\u{2009}", "\u{202F}", "\u{00A0}"], ' ', (string)$s);
    $r = @iconv('UTF-8', 'windows-1252//TRANSLIT//IGNORE', $s);
    return $r === false ? '' : $r;
}
function rude_eur($z) { return number_format((float)$z, 2, ',', '.') . ' €'; }

class RudePDF extends FPDF {
    public $eingang = '';
    public $kunde = false;
    public $spalten = [];
    function Header() {
        $this->SetFillColor(107, 52, 22);
        $this->Rect(0, 0, 210, 4, 'F');
        $this->SetXY(15, 11);
        $this->SetFont('Helvetica', 'B', 20);
        $this->SetTextColor(42, 26, 16);
        $this->Cell(120, 9, rude_t($this->kunde ? 'Deine Vorbestellung' : 'Vorbestellung'), 0, 0);
        $this->SetFont('Helvetica', '', 9);
        $this->SetTextColor(90, 70, 54);
        $this->Cell(60, 4.5, rude_t('Brötchenservice Rude'), 0, 2, 'R');
        $this->Cell(60, 4.5, rude_t(($this->kunde ? 'Bestellt: ' : 'Eingang: ') . $this->eingang), 0, 1, 'R');
        $this->Ln(4);
    }
    function Footer() {
        $this->SetY(-14);
        $this->SetDrawColor(234, 219, 194);
        $this->Line(15, $this->GetY(), 195, $this->GetY());
        $this->SetFont('Helvetica', '', 8);
        $this->SetTextColor(90, 70, 54);
        $this->Cell(120, 8, rude_t($this->kunde ? 'Brötchenservice Rude · Rude 36 · 24941 Flensburg · 0461 96582 · broetchen-service-rude.de' : 'Online-Bestellung über broetchen-service-rude.de · bitte beim Kunden bestätigen'), 0, 0);
        $this->Cell(60, 8, rude_t('Seite ' . $this->PageNo() . ' von {nb}'), 0, 0, 'R');
    }
    function Zeilen($w, $txt) {
        $cw = $this->CurrentFont['cw'];
        $wmax = ($w - 2 * $this->cMargin) * 1000 / $this->FontSize;
        $s = str_replace("\r", '', $txt);
        $nb = strlen($s);
        if ($nb > 0 && $s[$nb - 1] == "\n") $nb--;
        $sep = -1; $i = 0; $j = 0; $l = 0; $nl = 1;
        while ($i < $nb) {
            $c = $s[$i];
            if ($c == "\n") { $i++; $sep = -1; $j = $i; $l = 0; $nl++; continue; }
            if ($c == ' ') $sep = $i;
            $l += $cw[$c] ?? 500;
            if ($l > $wmax) {
                if ($sep == -1) { if ($i == $j) $i++; } else $i = $sep + 1;
                $sep = -1; $j = $i; $l = 0; $nl++;
            } else $i++;
        }
        return $nl;
    }
    function TabKopf() {
        $this->SetFont('Helvetica', 'B', 8.5);
        $this->SetFillColor(107, 52, 22);
        $this->SetTextColor(251, 246, 236);
        foreach ($this->spalten as $sp) $this->Cell($sp[1], 7, rude_t($sp[0]), 0, 0, $sp[2], true);
        $this->Ln();
    }
    // $werte[1] ist [Artikel, Zusatz]; Artikel fett, Zusatz klein darunter
    function Zeile($werte, $hell = false) {
        $hoehe = function ($i, $text, $stil, $gr) { $this->SetFont('Helvetica', $stil, $gr); return $this->Zeilen($this->spalten[$i][1], rude_t($text)); };
        $h = 0;
        foreach ($this->spalten as $i => $sp) {
            if ($i == 1) {
                $hh = $hoehe(1, $werte[1][0], 'B', 9.5) * 4.6 + ($werte[1][1] !== '' ? $hoehe(1, $werte[1][1], '', 8) * 3.8 : 0);
            } else {
                $hh = $hoehe($i, $werte[$i], $i == 0 ? 'B' : '', $i == 0 ? 11 : 9.5) * 4.6;
            }
            $h = max($h, $hh);
        }
        $h = max(7, $h + 2.6);
        if ($this->GetY() + $h > 280) { $this->AddPage(); $this->TabKopf(); }
        $x = 15; $y = $this->GetY();
        if ($hell) { $this->SetFillColor(251, 246, 236); $this->Rect($x, $y, 180, $h, 'F'); }
        foreach ($this->spalten as $i => $sp) {
            $this->SetXY($x, $y + 1.3);
            $this->SetTextColor(42, 26, 16);
            if ($i == 1) {
                $this->SetFont('Helvetica', 'B', 9.5);
                $this->MultiCell($sp[1], 4.6, rude_t($werte[1][0]), 0, 'L');
                if ($werte[1][1] !== '') {
                    $this->SetX($x);
                    $this->SetFont('Helvetica', '', 8);
                    $this->SetTextColor(90, 70, 54);
                    $this->MultiCell($sp[1], 3.8, rude_t($werte[1][1]), 0, 'L');
                }
            } else {
                $this->SetFont('Helvetica', $i == 0 ? 'B' : '', $i == 0 ? 11 : 9.5);
                $this->MultiCell($sp[1], 4.6, rude_t($werte[$i]), 0, $sp[2]);
            }
            $x += $sp[1];
        }
        $this->SetDrawColor(234, 219, 194);
        $this->Line(15, $y + $h, 195, $y + $h);
        $this->SetXY(15, $y + $h);
    }
    function Abschnitt($titel) {
        if ($this->GetY() + 28 > 280) $this->AddPage();
        $this->Ln(3);
        $this->SetFont('Helvetica', 'B', 12);
        $this->SetTextColor(178, 58, 38);
        $this->Cell(180, 7, rude_t($titel), 0, 1);
    }
}

function rude_bestell_pdf(array $b, $eingang, $kunde = false) {
    $str = function ($v, $max = 200) { return trim(mb_substr(preg_replace('/\s+/u', ' ', (string)$v), 0, $max)); };
    $posten = [];
    foreach (array_slice(is_array($b['posten'] ?? null) ? $b['posten'] : [], 0, 300) as $p) {
        if (!is_array($p)) continue;
        $m = max(0, min(999, (int)($p['menge'] ?? 0)));
        if (!$m) continue;
        $posten[] = ['typ' => $str($p['typ'] ?? '', 30), 'menge' => $m, 'artikel' => $str($p['artikel'] ?? '', 120), 'info' => $str($p['info'] ?? '', 160),
            'sorte' => $str($p['sorte'] ?? '', 40), 'wuensche' => $str($p['wuensche'] ?? '', 120), 'einzel' => max(0, min(1000, (float)($p['einzel'] ?? 0)))];
    }
    if (!$posten) return null;

    $pdf = new RudePDF('P', 'mm', 'A4');
    $pdf->eingang = $eingang;
    $pdf->kunde = $kunde;
    $pdf->AliasNbPages();
    $pdf->SetMargins(15, 12, 15);
    $pdf->SetAutoPageBreak(true, 18);
    $pdf->AddPage();

    // Termin und Kunde
    $y = $pdf->GetY();
    $pdf->SetFillColor(242, 230, 210);
    $pdf->Rect(15, $y, 180, 30, 'F');
    $pdf->SetXY(20, $y + 4);
    $pdf->SetFont('Helvetica', 'B', 8);
    $pdf->SetTextColor(178, 58, 38);
    $pdf->Cell(80, 4, rude_t(strtoupper($str($b['art'] ?? 'Abholung'))), 0, 2);
    $pdf->SetFont('Helvetica', 'B', 15);
    $pdf->SetTextColor(42, 26, 16);
    $pdf->MultiCell(82, 6.5, rude_t($str($b['termin'] ?? '')), 0, 'L');
    if ($str($b['adresse'] ?? '') !== '') {
        $pdf->SetX(20);
        $pdf->SetFont('Helvetica', '', 9.5);
        $pdf->MultiCell(82, 4.6, rude_t($str($b['adresse']) . ($str($b['zone'] ?? '') !== '' ? ' (Zone ' . $str($b['zone']) . ')' : '')), 0, 'L');
    }
    $pdf->SetXY(110, $y + 4);
    $pdf->SetFont('Helvetica', 'B', 8);
    $pdf->SetTextColor(178, 58, 38);
    $pdf->Cell(80, 4, rude_t($kunde ? 'DEINE DATEN' : 'KUNDE'), 0, 2);
    $pdf->SetFont('Helvetica', 'B', 11);
    $pdf->SetTextColor(42, 26, 16);
    $pdf->Cell(80, 5.5, rude_t($str($b['name'] ?? '', 100)), 0, 2);
    $pdf->SetFont('Helvetica', '', 9.5);
    foreach ([$str($b['firma'] ?? '', 100), 'Tel. ' . $str($b['tel'] ?? '', 40), $str($b['mail'] ?? '', 150)] as $z) {
        if ($z === '' || $z === 'Tel. ') continue;
        $pdf->Cell(80, 4.6, rude_t($z), 0, 2);
    }
    $pdf->SetY($y + 34);

    $extra = [];
    if ($str($b['rechnung'] ?? '', 300) !== '') $extra[] = ['Rechnung an', $str($b['rechnung'], 300)];
    if ($str($b['steuer'] ?? '', 40) !== '') $extra[] = ['USt-IdNr./StNr.', $str($b['steuer'], 40)];
    if ($str($b['verpackung'] ?? '') !== '') $extra[] = ['Verpackung', $str($b['verpackung'])];
    if ($str($b['hinweis'] ?? '', 1000) !== '') $extra[] = ['Hinweis', $str($b['hinweis'], 1000)];
    foreach ($extra as $e) {
        $pdf->SetFont('Helvetica', 'B', 9.5);
        $pdf->SetTextColor(42, 26, 16);
        $pdf->Cell(32, 5.2, rude_t($e[0] . ':'), 0, 0);
        $pdf->SetFont('Helvetica', '', 9.5);
        $pdf->MultiCell(148, 5.2, rude_t($e[1]), 0, 'L');
    }

    $pdf->spalten = [['Anz.', 14, 'C'], ['Artikel', 62, 'L'], ['Sorte', 28, 'L'], ['Wünsche', 36, 'L'], ['Einzel', 19, 'R'], ['Summe', 21, 'R']];
    $gruppen = ['Belegte Brötchen' => [], 'Mittagstisch' => []];
    foreach ($posten as $p) $gruppen[$p['typ'] === 'Mittagstisch' ? 'Mittagstisch' : 'Belegte Brötchen'][] = $p;
    usort($gruppen['Belegte Brötchen'], function ($a, $c) { return [$a['artikel'], $a['sorte'], $a['wuensche']] <=> [$c['artikel'], $c['sorte'], $c['wuensche']]; });

    $kueche = ['Weizen' => 0, 'Bauern' => 0, 'Mehrkorn' => 0, 'ganz' => 0, 'ohne Zwiebeln' => 0, 'ohne Butter' => 0];
    foreach ($gruppen['Belegte Brötchen'] as $p) {
        if (isset($kueche[$p['sorte']])) $kueche[$p['sorte']] += $p['menge']; else $kueche['ganz'] += $p['menge'];
        if (strpos($p['wuensche'], 'ohne Zwiebeln') !== false) $kueche['ohne Zwiebeln'] += $p['menge'];
        if (strpos($p['wuensche'], 'ohne Butter') !== false) $kueche['ohne Butter'] += $p['menge'];
    }
    // Küchen-Übersicht
    $halbe = $kueche['Weizen'] + $kueche['Bauern'] + $kueche['Mehrkorn'];
    if (!$kunde && $halbe + $kueche['ganz'] > 0) {
        $pdf->Abschnitt('Auf einen Blick');
        $pdf->SetFont('Helvetica', '', 10);
        $pdf->SetTextColor(42, 26, 16);
        $teile = [];
        foreach (['Weizen', 'Bauern', 'Mehrkorn'] as $s) if ($kueche[$s]) $teile[] = $kueche[$s] . ' ' . $s;
        if ($halbe) $pdf->MultiCell(180, 5.5, rude_t('Halbe Brötchen: ' . $halbe . ' (' . implode(', ', $teile) . ')'), 0, 'L');
        if ($kueche['ganz']) $pdf->MultiCell(180, 5.5, rude_t('Ganze Brötchen: ' . $kueche['ganz']), 0, 'L');
        $w = [];
        if ($kueche['ohne Zwiebeln']) $w[] = $kueche['ohne Zwiebeln'] . ' ohne Zwiebeln';
        if ($kueche['ohne Butter']) $w[] = $kueche['ohne Butter'] . ' ohne Butter';
        if ($w) $pdf->MultiCell(180, 5.5, rude_t('Sonderwünsche: ' . implode(', ', $w)), 0, 'L');
    }
    $waren = 0;
    foreach ($gruppen as $titel => $liste) {
        if (!$liste) continue;
        $anz = array_sum(array_column($liste, 'menge'));
        $pdf->Abschnitt($titel . ' (' . $anz . ')');
        $pdf->TabKopf();
        foreach ($liste as $i => $p) {
            $summe = $p['menge'] * $p['einzel']; $waren += $summe;
            $pdf->Zeile([$p['menge'] . '×', [$p['artikel'], $p['info']], $p['sorte'], $p['wuensche'], rude_eur($p['einzel']), rude_eur($summe)], $i % 2 == 1);
        }
    }

    // Summen
    $liefer = max(0, min(100, (float)($b['liefer'] ?? 0)));
    if ($pdf->GetY() > 245) $pdf->AddPage();
    $pdf->Ln(3);
    $zeilen = [['Warenwert', rude_eur($waren)]];
    if ($liefer > 0) $zeilen[] = ['Lieferung' . ($str($b['zone'] ?? '') !== '' ? ' Zone ' . $str($b['zone']) : ''), rude_eur($liefer)];
    foreach ($zeilen as $z) {
        $pdf->SetFont('Helvetica', '', 10);
        $pdf->SetX(115);
        $pdf->Cell(50, 6, rude_t($z[0]), 0, 0);
        $pdf->Cell(30, 6, rude_t($z[1]), 0, 1, 'R');
    }
    $pdf->SetX(115);
    $pdf->SetFillColor(107, 52, 22);
    $pdf->SetTextColor(251, 246, 236);
    $pdf->SetFont('Helvetica', 'B', 11.5);
    $pdf->Cell(50, 9, rude_t('  Gesamt (ca.)'), 0, 0, 'L', true);
    $pdf->Cell(30, 9, rude_t(rude_eur($waren + $liefer) . '  '), 0, 1, 'R', true);

    return $pdf->Output('S');
}
