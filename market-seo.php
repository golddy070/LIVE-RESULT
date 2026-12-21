<?php
// Shared public market feed for LIVE RESULT SEO routes.
const LR_SEO_SUPABASE_URL = 'https://mazmpqbenduljkklkstm.supabase.co';
const LR_SEO_SUPABASE_KEY = 'sb_publishable_G4erXVdOECXxkCI6JpJvyQ_WSAq7aTX';

function lr_seo_fetch_markets(): array {
    $url = LR_SEO_SUPABASE_URL . '/rest/v1/live_result_data?id=eq.1&select=data';
    $context = stream_context_create([
        'http' => [
            'method' => 'GET',
            'timeout' => 12,
            'ignore_errors' => true,
            'header' => "apikey: " . LR_SEO_SUPABASE_KEY . "\r\nAccept: application/json\r\n"
        ]
    ]);
    $body = @file_get_contents($url, false, $context);
    if ($body === false) {
        throw new RuntimeException('Market data service is temporarily unavailable.');
    }
    $rows = json_decode($body, true);
    if (!is_array($rows) || !isset($rows[0]['data']['markets']) || !is_array($rows[0]['data']['markets'])) {
        return [];
    }
    return array_values(array_filter($rows[0]['data']['markets'], static function ($market) {
        return is_array($market) && !empty($market['id']) && !empty($market['name']);
    }));
}

function lr_seo_slug(string $name): string {
    $name = trim($name);
    if (function_exists('iconv')) {
        $converted = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $name);
        if ($converted !== false) $name = $converted;
    }
    $slug = strtolower($name);
    $slug = preg_replace('/[^a-z0-9]+/', '-', $slug);
    $slug = trim((string)$slug, '-');
    return $slug !== '' ? $slug : 'market';
}

function lr_seo_market_routes(array $markets): array {
    $routes = [];
    $used = [];
    foreach ($markets as $market) {
        $id = (string)$market['id'];
        $name = trim((string)$market['name']);
        $slug = lr_seo_slug($name);
        if (isset($used[$slug])) {
            $suffix = preg_replace('/[^a-z0-9]+/i', '-', $id);
            $slug .= '-' . trim((string)$suffix, '-');
        }
        $used[$slug] = true;
        $routes[] = ['id' => $id, 'name' => $name, 'slug' => $slug];
    }
    return $routes;
}
