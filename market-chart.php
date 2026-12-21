<?php
require_once __DIR__ . '/market-seo.php';

$requestedSlug = strtolower(trim(rawurldecode((string)($_GET['slug'] ?? ''))));
$requestedSlug = trim($requestedSlug, "/ \\t\\n\\r\\0\\x0B");
$debugLookup = isset($_GET['debug']) && $_GET['debug'] === '1';
if (!$debugLookup && ($requestedSlug === '' || !preg_match('/^[a-z0-9-]+$/', $requestedSlug))) {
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
$normalizedRequest = preg_replace('/[^a-z0-9]+/', '', $requestedSlug);
foreach ($routes as $candidate) {
    $candidateSlug = strtolower((string)$candidate['slug']);
    $nameSlug = lr_seo_slug((string)$candidate['name']);
    $normalizedCandidate = preg_replace('/[^a-z0-9]+/', '', $candidateSlug);
    $normalizedName = preg_replace('/[^a-z0-9]+/', '', $nameSlug);

    // Accept the canonical generated slug, or its normalized market-name form.
    // This also handles harmless URL encoding and separator differences.
    if (
        $candidateSlug === $requestedSlug ||
        $nameSlug === $requestedSlug ||
        $normalizedCandidate === $normalizedRequest ||
        $normalizedName === $normalizedRequest
    ) {
        $market = $candidate;
        break;
    }
}
if ($debugLookup) {
    $matchTrace = [];
    foreach ($routes as $candidate) {
        $candidateSlug = strtolower((string)($candidate['slug'] ?? ''));
        $nameSlug = lr_seo_slug((string)($candidate['name'] ?? ''));
        $normalizedCandidate = preg_replace('/[^a-z0-9]+/', '', $candidateSlug);
        $normalizedName = preg_replace('/[^a-z0-9]+/', '', $nameSlug);
        $matchTrace[] = [
            'candidate' => $candidate,
            'candidate_slug_equals_request' => ($candidateSlug === $requestedSlug),
            'name_slug_equals_request' => ($nameSlug === $requestedSlug),
            'normalized_candidate_equals_request' => ($normalizedCandidate === $normalizedRequest),
            'normalized_name_equals_request' => ($normalizedName === $normalizedRequest)
        ];
    }
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode([
        'received_slug' => $requestedSlug,
        'normalized_request' => $normalizedRequest,
        'market_count' => count($routes),
        'matched_market' => $market,
        'first_candidate' => $routes[0] ?? null,
        'match_trace' => $matchTrace
    ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    exit;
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
