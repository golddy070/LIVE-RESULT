<?php
require_once __DIR__ . '/market-seo.php';

header('Content-Type: application/xml; charset=UTF-8');
header('Cache-Control: public, max-age=300');

function lr_xml(string $value): string {
    return htmlspecialchars($value, ENT_XML1 | ENT_COMPAT, 'UTF-8');
}

try {
    $markets = lr_seo_market_routes(lr_seo_fetch_markets());
} catch (Throwable $error) {
    http_response_code(503);
    echo "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n";
    echo "<!-- LIVE RESULT market feed temporarily unavailable; retry later. -->";
    exit;
}

echo "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n";
echo "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n";
echo "  <url><loc>https://liveresult.in/</loc></url>\n";
foreach ($markets as $market) {
    $pretty = 'https://liveresult.in/charts/' . rawurlencode($market['slug']) . '/';
    $share = 'https://liveresult.in/?chart=' . rawurlencode($market['id']) . '&amp;mode=panel';
    echo '  <url><loc>' . lr_xml($pretty) . "</loc></url>\n";
    echo '  <url><loc>' . lr_xml($share) . "</loc></url>\n";
}
echo "</urlset>\n";
