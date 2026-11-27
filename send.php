<?php
/**
 * Обработчик заявок. PHP 7.4+. Только для хостинга с PHP.
 * На Cloudflare Pages и другом статическом хостинге НЕ размещать:
 * файл будет показан как текст вместе с настройками.
 * Проверка на сервере: откройте https://ваш-домен/send.php, должен появиться JSON «Метод не поддерживается».
 */

$CONFIG = array(
    'to'               => array('info@your-domain.ru'), // ЗАМЕНИТЬ: куда приходят заявки (можно несколько)
    'from'             => 'noreply@your-domain.ru',     // ЗАМЕНИТЬ: ящик на домене сайта
    'site_name'        => 'Длинный кадр',
    'timezone'         => 'Europe/Moscow',
    'telegram_token'   => '',                           // по желанию: токен бота
    'telegram_chat_id' => '',                           // по желанию: ID чата
    'allowed_hosts'    => array(),                      // например array('your-domain.ru','www.your-domain.ru'); пусто = проверка выключена
    'min_interval'     => 30,                           // секунд между заявками с одного IP
    'max_per_hour'     => 5,                            // заявок в час с одного IP
    'ip_header'        => '',                           // например 'HTTP_X_FORWARDED_FOR' за прокси
);

@ini_set('display_errors', '0');
error_reporting(E_ALL);

function respond($code, $ok, $error = null)
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    $out = array('ok' => $ok);
    if (!$ok) { $out['error'] = $error; }
    echo json_encode($out, JSON_UNESCAPED_UNICODE);
    exit;
}

function clean($s, $max)
{
    $s = is_string($s) ? $s : '';
    $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s);
    if ($s === null) { $s = ''; }
    $s = trim($s);
    return mb_substr($s, 0, $max, 'UTF-8');
}

function b64subject($s)
{
    return '=?UTF-8?B?' . base64_encode($s) . '?=';
}

if (!isset($_SERVER['REQUEST_METHOD']) || $_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    respond(405, false, 'Метод не поддерживается');
}

if (empty($CONFIG['to'])) {
    error_log('send.php: не задан получатель');
    respond(500, false, 'Форма не настроена');
}
foreach ($CONFIG['to'] as $addr) {
    if (strpos($addr, 'your-domain') !== false) {
        error_log('send.php: в настройках остался адрес your-domain, форма не настроена');
        respond(500, false, 'Форма не настроена');
    }
}

date_default_timezone_set($CONFIG['timezone']);

/* Проверка домена */
if (!empty($CONFIG['allowed_hosts'])) {
    $src = '';
    if (!empty($_SERVER['HTTP_ORIGIN'])) { $src = $_SERVER['HTTP_ORIGIN']; }
    elseif (!empty($_SERVER['HTTP_REFERER'])) { $src = $_SERVER['HTTP_REFERER']; }
    $host = $src !== '' ? parse_url($src, PHP_URL_HOST) : null;
    if (!$host || !in_array(strtolower($host), array_map('strtolower', $CONFIG['allowed_hosts']), true)) {
        respond(403, false, 'Домен не разрешён');
    }
}

/* Тело запроса */
$raw = file_get_contents('php://input', false, null, 0, 20481);
if ($raw !== false && strlen($raw) > 20480) {
    respond(413, false, 'Слишком большой запрос');
}
$in = null;
if ($raw !== false && $raw !== '') {
    $in = json_decode($raw, true);
}
if (!is_array($in)) { $in = $_POST; }

/* Ловушка */
if (!empty($in['website'])) {
    respond(200, true);
}

$name    = clean(isset($in['name']) ? $in['name'] : '', 100);
$contact = clean(isset($in['contact']) ? $in['contact'] : '', 150);
$type    = clean(isset($in['type']) ? $in['type'] : '', 80);
$message = clean(isset($in['message']) ? $in['message'] : '', 3000);

if ($name === '' || $contact === '') {
    respond(422, false, 'Укажите имя и контакт.');
}

$isEmail = (bool) filter_var($contact, FILTER_VALIDATE_EMAIL);
$digits  = preg_replace('/\D/', '', $contact);
$isPhone = preg_match('/^[+\d\s()\-.]+$/', $contact) && strlen($digits) >= 6 && strlen($digits) <= 15;
$isTg    = (bool) preg_match('/^@[A-Za-z0-9_]{5,32}$/', $contact);
if (!$isEmail && !$isPhone && !$isTg) {
    respond(422, false, 'Укажите телефон, email или Telegram вида @name.');
}

/* Лимит по IP */
$ip = '';
if ($CONFIG['ip_header'] !== '' && !empty($_SERVER[$CONFIG['ip_header']])) {
    $parts = explode(',', $_SERVER[$CONFIG['ip_header']]);
    $ip = trim($parts[0]);
}
if ($ip === '' && !empty($_SERVER['REMOTE_ADDR'])) { $ip = $_SERVER['REMOTE_ADDR']; }
$ip = preg_replace('/[^0-9a-fA-F:.]/', '', $ip);

$limitFile = rtrim(sys_get_temp_dir(), '/\\') . '/send_php_' . md5($ip . __FILE__) . '.json';
$fh = @fopen($limitFile, 'c+');
if ($fh) {
    if (flock($fh, LOCK_EX)) {
        $now = time();
        $stored = json_decode(stream_get_contents($fh), true);
        $times = (is_array($stored) && isset($stored['t']) && is_array($stored['t'])) ? $stored['t'] : array();
        $times = array_values(array_filter($times, function ($t) use ($now) { return ($now - (int) $t) < 3600; }));
        $last = $times ? max($times) : 0;
        if ($last && ($now - $last) < $CONFIG['min_interval']) {
            flock($fh, LOCK_UN); fclose($fh);
            respond(429, false, 'Слишком часто. Попробуйте через минуту.');
        }
        if (count($times) >= $CONFIG['max_per_hour']) {
            flock($fh, LOCK_UN); fclose($fh);
            respond(429, false, 'Слишком много заявок. Позвоните или напишите нам.');
        }
        $times[] = $now;
        ftruncate($fh, 0); rewind($fh);
        fwrite($fh, json_encode(array('t' => $times)));
        fflush($fh);
        flock($fh, LOCK_UN);
    }
    fclose($fh);
}

/* Текст заявки */
$when = date('d.m.Y H:i');
$text  = "Новая заявка с сайта {$CONFIG['site_name']}\n\n";
$text .= "Имя: {$name}\nКонтакт: {$contact}\n";
if ($type !== '') { $text .= "Тип: {$type}\n"; }
if ($message !== '') { $text .= "\nСообщение:\n{$message}\n"; }
$text .= "\nВремя: {$when}\nIP: {$ip}\n";

$sent = false;

/* Почта */
$subject = b64subject('Заявка с сайта: ' . $CONFIG['site_name']);
$headers = array(
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    'From: ' . b64subject($CONFIG['site_name']) . ' <' . $CONFIG['from'] . '>',
);
if ($isEmail) { $headers[] = 'Reply-To: ' . $contact; }
$body = chunk_split(base64_encode($text));
foreach ($CONFIG['to'] as $addr) {
    if (@mail($addr, $subject, $body, implode("\r\n", $headers), '-f' . $CONFIG['from'])) {
        $sent = true;
    } else {
        error_log('send.php: mail() не отправил письмо на ' . $addr);
    }
}

/* Telegram */
if ($CONFIG['telegram_token'] !== '' && $CONFIG['telegram_chat_id'] !== '') {
    $url = 'https://api.telegram.org/bot' . $CONFIG['telegram_token'] . '/sendMessage';
    $post = http_build_query(array(
        'chat_id' => $CONFIG['telegram_chat_id'],
        'text'    => mb_substr($text, 0, 4000, 'UTF-8'),
    ));
    $res = false;
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_POSTFIELDS => $post, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8));
        $res = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($res !== false && $code === 200) { $sent = true; }
        else { error_log('send.php: Telegram ответил кодом ' . $code); }
    } else {
        $ctx = stream_context_create(array('http' => array('method' => 'POST', 'header' => "Content-Type: application/x-www-form-urlencoded\r\n", 'content' => $post, 'timeout' => 8)));
        $res = @file_get_contents($url, false, $ctx);
        if ($res !== false) { $sent = true; } else { error_log('send.php: Telegram недоступен'); }
    }
}

if ($sent) { respond(200, true); }
respond(500, false, 'Не удалось отправить. Позвоните или напишите нам.');
