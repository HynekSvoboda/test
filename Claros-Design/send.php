<?php
/**
 * CLAROS DESIGN – Zabezpečený serverový odesílač poptávkového formuláře
 *
 * Zajištěná ochrana proti útokům:
 * - CSRF token s časovou platností a SameSite=Strict cookie
 * - Ověření původu požadavku (Origin / Referer proti HTTP_HOST)
 * - Omezení počtu odeslání z jedné IP adresy (rate limiting s flock)
 * - Skryté pole proti robotům (honeypot) + minimální doba vyplnění
 * - Ochrana proti Email Header Injection (zákaz řídicích znaků a zalomení řádků)
 * - Střísněná kontrola obrázku: is_uploaded_file, finfo MIME, getimagesize,
 *   překódování přes GD v paměti (odstranění EXIF a případného vloženého kódu),
 *   soubor se nikdy neukládá na disk serveru.
 */

declare(strict_types=1);

/* ==========================================================================
   1. KONFIGURACE PRO VÁŠ HOSTING
   ========================================================================== */
const MAIL_TO = 'claros.design@seznam.cz';
// Odesílatel musí být adresa na vaší doméně (kvůli SPF/DKIM a ochraně před spamem):
const MAIL_FROM = 'web@clarosdesign.cz';
const MAIL_FROM_NAME = 'Claros Design Web';

const MAX_POST_BYTES = 6815744; // 6,5 MB celkový požadavek
const MAX_FILE_BYTES = 5242880; // 5 MB obrázek
const MAX_IMAGE_DIM = 6000;
const MAX_IMAGE_PIXELS = 25000000;
const EXPORT_MAX_EDGE = 2000;
const MIN_FILL_SECONDS = 2;
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW = 900; // 15 minut

$ALLOWED_TOPICS = [
    'Laserové gravírování',
    'Samolepky a řezaná grafika',
    'Grafika a logo',
    'Vizitky a tiskoviny',
    'Osobní dárky',
];

/* ==========================================================================
   2. BEZPEČNOSTNÍ HLAVIČKY A RELACE
   ========================================================================== */
header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

$isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443);

session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'httponly' => true,
    'secure' => $isHttps,
    'samesite' => 'Strict',
]);
ini_set('session.use_strict_mode', '1');
session_start();

/* ==========================================================================
   3. VYDÁNÍ CSRF TOKENU (GET ?csrf=1)
   ========================================================================== */
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET' && isset($_GET['csrf'])) {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        $_SESSION['csrf_issued_at'] = time();
    }
    respond(200, [
        'success' => true,
        'csrf_token' => $_SESSION['csrf_token'],
    ]);
}

if ($method !== 'POST') {
    respond(405, ['success' => false, 'error' => 'Nepovolená metoda požadavku.']);
}

/* ==========================================================================
   4. KONTROLA VELIKOSTI POŽADAVKU, PŮVODU, CSRF A RATE LIMITU
   ========================================================================== */
$contentLength = isset($_SERVER['CONTENT_LENGTH']) ? (int) $_SERVER['CONTENT_LENGTH'] : 0;
if ($contentLength > MAX_POST_BYTES) {
    respond(413, ['success' => false, 'error' => 'Odeslaná data překračují maximální povolenou velikost.']);
}

if (!verifySameOrigin()) {
    respond(403, ['success' => false, 'error' => 'Požadavek nebyl odeslán z povolené adresy webu.']);
}

$submittedToken = $_POST['csrf_token'] ?? ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
$sessionToken = $_SESSION['csrf_token'] ?? '';
if (!is_string($submittedToken) || $sessionToken === '' || !hash_equals($sessionToken, $submittedToken)) {
    respond(403, ['success' => false, 'error' => 'Platnost bezpečnostního tokenu vypršela. Obnovte prosím stránku.']);
}

$issuedAt = (int) ($_SESSION['csrf_issued_at'] ?? 0);
if ($issuedAt > 0 && (time() - $issuedAt) < MIN_FILL_SECONDS) {
    respond(429, ['success' => false, 'error' => 'Formulář byl odeslán příliš rychle. Zkuste to prosím za okamžik.']);
}

$clientIp = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
if (!checkRateLimit($clientIp, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW)) {
    respond(429, ['success' => false, 'error' => 'Příliš mnoho odeslaných požadavků. Zkuste to prosím za několik minut.']);
}

/* ==========================================================================
   5. VALIDACE A OŠETŘENÍ TEXTOVÝCH VSTUPŮ
   ========================================================================== */
$honeypot = $_POST['website'] ?? '';
if (is_string($honeypot) && trim($honeypot) !== '') {
    respond(400, ['success' => false, 'error' => 'Požadavek byl zablokován ochranou proti spamu.']);
}

$name = trim((string) ($_POST['name'] ?? ''));
$email = trim((string) ($_POST['email'] ?? ''));
$topic = trim((string) ($_POST['topic'] ?? ''));
$message = trim((string) ($_POST['message'] ?? ''));

foreach ([$name, $email, $topic, $message] as $fieldVal) {
    if (!mb_check_encoding($fieldVal, 'UTF-8')) {
        respond(400, ['success' => false, 'error' => 'Neplatné kódování textu.']);
    }
}

if ($name === '' || $email === '' || $message === '') {
    respond(400, ['success' => false, 'error' => 'Vyplňte prosím jméno, e-mail a popis zakázky.']);
}

if (!in_array($topic, $ALLOWED_TOPICS, true)) {
    respond(400, ['success' => false, 'error' => 'Vybraná oblast poptávky není platná.']);
}

if (hasHeaderControlChars($name) || hasHeaderControlChars($email) || hasHeaderControlChars($topic)) {
    respond(400, ['success' => false, 'error' => 'Vstupní pole obsahují nepovolené znaky.']);
}

if (mb_strlen($name, 'UTF-8') > 100) {
    respond(400, ['success' => false, 'error' => 'Jméno může mít nejvýše 100 znaků.']);
}

if (mb_strlen($email, 'UTF-8') > 120 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
    respond(400, ['success' => false, 'error' => 'Zadejte prosím platnou e-mailovou adresu.']);
}

$msgLen = mb_strlen($message, 'UTF-8');
if ($msgLen < 10 || $msgLen > 2000) {
    respond(400, ['success' => false, 'error' => 'Popis zakázky musí mít mezi 10 a 2000 znaky.']);
}

/* ==========================================================================
   6. BEZPEČNOSTNÍ KONTROLA A PŘEKÓDOVÁNÍ NAHRANÉHO OBRÁZKU (POUZE V PAMĚTI)
   ========================================================================== */
$sanitizedAttachment = null;

if (isset($_FILES['attachment']) && is_array($_FILES['attachment'])) {
    $errCode = (int) ($_FILES['attachment']['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($errCode !== UPLOAD_ERR_NO_FILE) {
        $sanitizedAttachment = sanitizeUploadedImage($_FILES['attachment']);
    }
}

/* ==========================================================================
   7. SESTAVENÍ A ODESLÁNÍ E-MAILU
   ========================================================================== */
$subjectText = 'Nová poptávka z webu Claros Design – ' . $topic;
$encodedSubject = '=?UTF-8?B?' . base64_encode($subjectText) . '?=';
$encodedFromName = '=?UTF-8?B?' . base64_encode(MAIL_FROM_NAME) . '?=';

$cleanMessage = str_replace(["\r\n", "\r"], "\n", $message);
$textBody = implode("\n", [
    'Nová nezávazná poptávka z webu Claros Design',
    '==========================================',
    'Oblast: ' . $topic,
    'Jméno zákazníka: ' . $name,
    'E-mail zákazníka: ' . $email,
    'Čas odeslání: ' . date('d.m.Y H:i:s'),
    '',
    'Zpráva:',
    $cleanMessage,
    '',
]);

$headers = [
    'MIME-Version: 1.0',
    'From: ' . $encodedFromName . ' <' . MAIL_FROM . '>',
    'Reply-To: ' . $email,
    'X-Mailer: ClarosDesign-Mailer',
];

if ($sanitizedAttachment === null) {
    $headers[] = 'Content-Type: text/plain; charset=UTF-8';
    $headers[] = 'Content-Transfer-Encoding: base64';
    $mailBody = chunk_split(base64_encode($textBody));
} else {
    $boundary = 'claros_' . bin2hex(random_bytes(16));
    $headers[] = 'Content-Type: multipart/mixed; boundary="' . $boundary . '"';

    $parts = [];
    $parts[] = '--' . $boundary;
    $parts[] = 'Content-Type: text/plain; charset=UTF-8';
    $parts[] = 'Content-Transfer-Encoding: base64';
    $parts[] = '';
    $parts[] = chunk_split(base64_encode($textBody));

    $parts[] = '--' . $boundary;
    $parts[] = 'Content-Type: ' . $sanitizedAttachment['mime'] . '; name="' . $sanitizedAttachment['filename'] . '"';
    $parts[] = 'Content-Transfer-Encoding: base64';
    $parts[] = 'Content-Disposition: attachment; filename="' . $sanitizedAttachment['filename'] . '"';
    $parts[] = '';
    $parts[] = chunk_split(base64_encode($sanitizedAttachment['bytes']));
    $parts[] = '--' . $boundary . '--';

    $mailBody = implode("\r\n", $parts);
}

$sent = @mail(MAIL_TO, $encodedSubject, $mailBody, implode("\r\n", $headers));
if (!$sent) {
    respond(500, ['success' => false, 'error' => 'Zprávu se nepodařilo předat poštovnímu serveru. Napište prosím přímo na ' . MAIL_TO . '.']);
}

// Rotace CSRF tokenu po úspěšném odeslání
$_SESSION['csrf_token'] = bin2hex(random_bytes(32));
$_SESSION['csrf_issued_at'] = time();

respond(200, ['success' => true]);

/* ==========================================================================
   POMOCNÉ FUNKCE
   ========================================================================== */
function respond(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function hasHeaderControlChars(string $value): bool
{
    return preg_match('/[\r\n\0\x01-\x1F\x7F]/', $value) === 1;
}

function verifySameOrigin(): bool
{
    $host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
    if ($host === '') {
        return false;
    }

    $source = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
    if ($source === '') {
        return false;
    }

    $parsed = parse_url($source);
    if (!is_array($parsed) || empty($parsed['host'])) {
        return false;
    }

    $sourceHost = strtolower($parsed['host']);
    if (!empty($parsed['port'])) {
        $sourceHost .= ':' . $parsed['port'];
    }

    return hash_equals($host, $sourceHost) || hash_equals(preg_replace('/:\d+$/', '', $host), strtolower($parsed['host']));
}

function checkRateLimit(string $ip, int $maxAttempts, int $windowSeconds): bool
{
    $lockFile = rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR)
        . DIRECTORY_SEPARATOR
        . 'claros_rl_' . hash('sha256', $ip) . '.json';

    $fp = @fopen($lockFile, 'c+');
    if ($fp === false) {
        return true;
    }

    if (!flock($fp, LOCK_EX)) {
        fclose($fp);
        return true;
    }

    $now = time();
    $raw = stream_get_contents($fp);
    $timestamps = json_decode($raw ?: '[]', true);
    if (!is_array($timestamps)) {
        $timestamps = [];
    }

    $timestamps = array_values(array_filter(
        $timestamps,
        static fn ($ts): bool => is_int($ts) && ($now - $ts) < $windowSeconds
    ));

    if (count($timestamps) >= $maxAttempts) {
        flock($fp, LOCK_UN);
        fclose($fp);
        return false;
    }

    $timestamps[] = $now;
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, json_encode($timestamps));
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);

    return true;
}

function sanitizeUploadedImage(array $file): array
{
    $errCode = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($errCode !== UPLOAD_ERR_OK) {
        respond(400, ['success' => false, 'error' => 'Nahrání obrázku se nezdařilo (chyba přenosu).']);
    }

    $tmpPath = (string) ($file['tmp_name'] ?? '');
    if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
        respond(400, ['success' => false, 'error' => 'Neplatný nahraný soubor.']);
    }

    $size = (int) ($file['size'] ?? 0);
    if ($size <= 0 || $size > MAX_FILE_BYTES) {
        respond(400, ['success' => false, 'error' => 'Obrázek smí mít velikost maximálně 5 MB.']);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $realMime = (string) $finfo->file($tmpPath);
    $allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!in_array($realMime, $allowedMimes, true)) {
        respond(400, ['success' => false, 'error' => 'Povoleny jsou pouze platné obrázky JPG, PNG nebo WebP.']);
    }

    $imgInfo = @getimagesize($tmpPath);
    if (!is_array($imgInfo) || empty($imgInfo[0]) || empty($imgInfo[1])) {
        respond(400, ['success' => false, 'error' => 'Soubor nelze ověřit jako platný obrázek.']);
    }

    $width = (int) $imgInfo[0];
    $height = (int) $imgInfo[1];
    if ($width <= 0 || $height <= 0 || $width > MAX_IMAGE_DIM || $height > MAX_IMAGE_DIM || ($width * $height) > MAX_IMAGE_PIXELS) {
        respond(400, ['success' => false, 'error' => 'Rozměry obrázku překračují bezpečný limit 6000 × 6000 px.']);
    }

    if (!function_exists('imagecreatetruecolor')) {
        respond(500, ['success' => false, 'error' => 'Server nemá aktivní knihovnu GD pro bezpečné zpracování obrázků.']);
    }

    $srcImg = match ($realMime) {
        'image/jpeg' => @imagecreatefromjpeg($tmpPath),
        'image/png' => @imagecreatefrompng($tmpPath),
        'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($tmpPath) : false,
        default => false,
    };

    if (!$srcImg) {
        respond(400, ['success' => false, 'error' => 'Obrázek se nepodařilo bezpečně dekódovat.']);
    }

    $scale = min(1.0, EXPORT_MAX_EDGE / max($width, $height));
    $outW = max(1, (int) round($width * $scale));
    $outH = max(1, (int) round($height * $scale));

    $dstImg = imagecreatetruecolor($outW, $outH);
    $isPng = ($realMime === 'image/png');

    if ($isPng) {
        imagealphablending($dstImg, false);
        imagesavealpha($dstImg, true);
        $transparent = imagecolorallocatealpha($dstImg, 0, 0, 0, 127);
        imagefilledrectangle($dstImg, 0, 0, $outW, $outH, $transparent);
    } else {
        $white = imagecolorallocate($dstImg, 255, 255, 255);
        imagefilledrectangle($dstImg, 0, 0, $outW, $outH, $white);
    }

    imagecopyresampled($dstImg, $srcImg, 0, 0, 0, 0, $outW, $outH, $width, $height);
    imagedestroy($srcImg);

    ob_start();
    if ($isPng) {
        imagepng($dstImg, null, 6);
        $outMime = 'image/png';
        $ext = 'png';
    } else {
        imagejpeg($dstImg, null, 90);
        $outMime = 'image/jpeg';
        $ext = 'jpg';
    }
    $cleanBytes = (string) ob_get_clean();
    imagedestroy($dstImg);

    if ($cleanBytes === '') {
        respond(500, ['success' => false, 'error' => 'Překódování obrázku selhalo.']);
    }

    return [
        'mime' => $outMime,
        'filename' => 'priloha-' . date('Ymd-His') . '.' . $ext,
        'bytes' => $cleanBytes,
    ];
}
