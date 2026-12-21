<?php
require_once __DIR__ . '/market-seo.php';

$requestedSlug = strtolower(trim((string)($_GET['slug'] ?? '')));
if ($requestedSlug === '' || !preg_match('/^[a-z0-9-]+$/', $requestedSlug)) {
    http_response_code(404);
    exit('Market chart not found.');
}

try {
    $routes = lr_seo_market_routes(lr_seo_fetch_markets());
} catch (Throwable $error) {
    http_response_code(503);
    header('Retry-After: 60');
    exit('Market chart is temporarily unavailable. Please try again shortly.');
}

$market = null;
foreach ($routes as $candidate) {
    if ($candidate['slug'] === $requestedSlug) {
        $market = $candidate;
        break;
    }
}
if ($market === null) {
    http_response_code(404);
    exit('Market chart not found.');
}

$templatePath = __DIR__ . '/charts/kalyan/index.html';
$html = @file_get_contents($templatePath);
if ($html === false) {
    http_response_code(500);
    exit('Chart template is unavailable.');
}

$name = $market['name'];
$title = $name . ' Chart | LIVE RESULT';
$description = 'View the latest ' . $name . ' result and historical ' . $name . ' chart on LIVE RESULT.';
$canonical = 'https://liveresult.in/charts/' . rawurlencode($market['slug']) . '/';

$html = preg_replace('/<title>.*?<\/title>/is', '<title>' . htmlspecialchars($title, ENT_QUOTES, 'UTF-8') . '</title>', $html, 1);
$html = preg_replace('/<meta\s+name="description"\s+content="[^"]*"\s*\/?\s*>/i', '<meta name="description" content="' . htmlspecialchars($description, ENT_QUOTES, 'UTF-8') . '">', $html, 1);
$html = preg_replace('/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?\s*>/i', '<link rel="canonical" href="' . htmlspecialchars($canonical, ENT_QUOTES, 'UTF-8') . '">', $html, 1);
$html = preg_replace('/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?\s*>/i', '<meta property="og:title" content="' . htmlspecialchars($title, ENT_QUOTES, 'UTF-8') . '">', $html, 1);
$html = preg_replace('/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?\s*>/i', '<meta property="og:description" content="' . htmlspecialchars($description, ENT_QUOTES, 'UTF-8') . '">', $html, 1);
$html = preg_replace('/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?\s*>/i', '<meta property="og:url" content="' . htmlspecialchars($canonical, ENT_QUOTES, 'UTF-8') . '">', $html, 1);
$marketIdJson = json_encode($market['id'], JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT);
$html = preg_replace('/chartRoute\.searchParams\.set\("chart","[^"]*"\)/', 'chartRoute.searchParams.set("chart",' . $marketIdJson . ')', $html, 1);

header('Content-Type: text/html; charset=UTF-8');
header('Cache-Control: public, max-age=300');
echo $html;
