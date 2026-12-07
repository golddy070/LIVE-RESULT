import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-emergency-cron-secret",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST required" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const expectedSecret = Deno.env.get("EMERGENCY_CRON_SECRET");
  const suppliedSecret = req.headers.get("x-emergency-cron-secret");
  if (!expectedSecret || !suppliedSecret || suppliedSecret !== expectedSecret) {
    return new Response(JSON.stringify({ error: "Unauthorized scheduler request" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: "Server environment is incomplete" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const { data, error } = await supabase
      .from("live_result_data")
      .select("data")
      .eq("id", 1)
      .single();
    if (error) throw error;

    const markets = Array.isArray(data?.data?.markets) ? data.data.markets : [];
    const { data: enabledConfigs, error: configError } = await supabase
      .from("emergency_weekly_results")
      .select("market_id")
      .eq("enabled", true);
    if (configError) throw configError;

    const enabledMarketIds = new Set(
      (enabledConfigs ?? []).map((config: { market_id: string }) => config.market_id),
    );
    const results = await Promise.all(markets
      .filter((market: Record<string, unknown>) =>
        typeof market.id === "string" && enabledMarketIds.has(market.id))
      .map(async (market: Record<string, unknown>) => {
        const { data: outcome, error: rpcError } = await supabase.rpc(
          "process_emergency_market",
          { p_market_id: market.id },
        );
        if (rpcError) {
          return { market_id: market.id, status: "error", message: rpcError.message };
        }
        return { market_id: market.id, ...(outcome ?? { status: "no_response" }) };
      }));

    return new Response(JSON.stringify({
      ok: true,
      checked: results.length,
      results,
    }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected scheduler error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
