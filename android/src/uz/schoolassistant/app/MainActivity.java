package uz.schoolassistant.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.Manifest;
import android.content.pm.PackageManager;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.text.InputType;
import android.text.TextUtils;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * School Assistant AI for Android, standalone: the website and app (assets/www, a copy of public/)
 * are served from inside the APK at https://appassets.androidplatform.net, and AI requests go
 * straight from the phone to Gemini. Only the robot link (live screen, command queue) needs the
 * school server; its address is set in Profile -> Server address.
 *
 * window.SAAndroid gives the page: chat (Gemini), clipboard, file saving, printing, voice input.
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String ORIGIN = "https://" + HOST;
    private static final String PREFS = "school-ai";
    private static final String KEY_SERVER = "server";
    private static final String KEY_ROUTE = "ai-route";
    private static final int REQ_FILE = 1;
    private static final int REQ_SPEECH = 2;
    private static final int REQ_MIC = 3;
    private SpeechRecognizer recognizer;
    private String listenLang = "";
    private static final int THINKING_BUDGET = 1024;
    private static final Map<String, String> PAGES = new HashMap<>();
    static {
        PAGES.put("/", "index.html");
        PAGES.put("/app", "app.html");
        PAGES.put("/robot", "robot.html");
    }

    private WebView web;
    private WebView printView; // kept alive until the print job is handed over
    private ValueCallback<Uri[]> fileCallback;
    private SharedPreferences prefs;
    private AlertDialog serverDialog;
    private boolean offline;
    private final ExecutorService ai = Executors.newFixedThreadPool(3);
    // read-aloud: WebView has no speechSynthesis, so the AI page uses Android's TextToSpeech
    private TextToSpeech tts;
    private boolean ttsReady;
    private String pendingText, pendingLang;

    private void speakNow(String text, String lang) {
        if (tts == null || !ttsReady) {
            pendingText = text; pendingLang = lang;
            if (tts == null) tts = new TextToSpeech(this, status -> {
                ttsReady = status == TextToSpeech.SUCCESS;
                if (!ttsReady) { Toast.makeText(this, R.string.no_tts, Toast.LENGTH_LONG).show(); return; }
                if (pendingText != null) { String t = pendingText; pendingText = null; speakNow(t, pendingLang); }
            });
            return;
        }
        int r = tts.setLanguage(Locale.forLanguageTag(lang == null || lang.isEmpty() ? "uz-UZ" : lang));
        if (r < 0 && lang != null && lang.startsWith("uz")) r = tts.setLanguage(Locale.forLanguageTag("tr")); // a Turkish voice reads Latin Uzbek reasonably
        if (r < 0) r = tts.setLanguage(Locale.getDefault()); // better any voice than silence
        if (r < 0) { Toast.makeText(this, R.string.no_tts, Toast.LENGTH_LONG).show(); return; }
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "school-ai");
    }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);

        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT); // the splash (window background) shows until the page paints
        FrameLayout root = new FrameLayout(this);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        // the layout is built for phones already; the system "large font" setting would otherwise
        // scale every text by up to 2x and push cards and buttons off the screen. Keep a little of it.
        s.setTextZoom(Math.max(100, Math.min(115, Math.round(getResources().getConfiguration().fontScale * 100))));
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        // pages are https (from the APK); the robot server on the school Wi-Fi is plain http
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " SchoolAssistantAndroid/" + getString(R.string.app_version));

        web.addJavascriptInterface(new Bridge(), "SAAndroid");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());

        if (saved != null && web.restoreState(saved) != null) return;
        loadApp();
    }

    private void loadApp() {
        offline = false;
        web.loadUrl(ORIGIN + "/app");
    }

    // ---------- robot server address ----------
    private String server() {
        return prefs.getString(KEY_SERVER, getString(R.string.default_server));
    }

    private static String normalize(String raw) {
        String u = raw.trim();
        if (u.isEmpty()) return null;
        if (!u.startsWith("http://") && !u.startsWith("https://")) u = "http://" + u;
        while (u.endsWith("/")) u = u.substring(0, u.length() - 1);
        if (u.endsWith("/app")) u = u.substring(0, u.length() - 4);
        Uri p = Uri.parse(u);
        if (TextUtils.isEmpty(p.getHost())) return null;
        // a bare IP without a port almost always means the default server port
        if (p.getPort() == -1 && "http".equals(p.getScheme()) && p.getHost().matches("[0-9.]+")) u = u + ":3000";
        return u;
    }

    private void askServer() {
        if (serverDialog != null && serverDialog.isShowing()) return;
        final EditText input = new EditText(this);
        input.setSingleLine(true);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setText(server());
        input.setSelection(input.getText().length());
        FrameLayout box = new FrameLayout(this);
        int pad = (int) (20 * getResources().getDisplayMetrics().density);
        box.setPadding(pad, pad / 2, pad, 0);
        box.addView(input);

        serverDialog = new AlertDialog.Builder(this, android.R.style.Theme_Material_Dialog_Alert)
                .setTitle(R.string.server_title)
                .setMessage(R.string.server_msg)
                .setView(box)
                .setPositiveButton(R.string.save, null)
                .setNegativeButton(R.string.cancel, null)
                .create();
        serverDialog.setOnShowListener(d -> serverDialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            String u = normalize(input.getText().toString());
            if (u == null) { input.setError("http://192.168.x.x:3000"); return; }
            prefs.edit().putString(KEY_SERVER, u).apply();
            serverDialog.dismiss();
            web.reload(); // pages read the address when they load
        }));
        serverDialog.show();
    }

    // ---------- files from the APK ----------
    private static String mime(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".webmanifest")) return "application/manifest+json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".ico")) return "image/x-icon";
        if (p.endsWith(".csv")) return "text/csv";
        if (p.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }

    private static WebResourceResponse respond(int status, String reason, String mime, byte[] body) {
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-cache");
        h.put("Access-Control-Allow-Origin", ORIGIN);
        boolean text = mime.startsWith("text/") || mime.contains("json") || mime.contains("svg");
        return new WebResourceResponse(mime, text ? "utf-8" : null, status, reason, h, new ByteArrayInputStream(body));
    }

    private static WebResourceResponse json(int status, String body) {
        return respond(status, status == 200 ? "OK" : "Error", "application/json", body.getBytes(StandardCharsets.UTF_8));
    }

    private byte[] asset(String rel) {
        try (InputStream in = getAssets().open("www/" + rel)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toByteArray();
        } catch (IOException e) {
            return null;
        }
    }

    private WebResourceResponse serveLocal(Uri u) {
        String path = u.getPath() == null || u.getPath().isEmpty() ? "/" : u.getPath();
        if (path.startsWith("/api/")) {
            if (path.equals("/api/health")) return json(200, "{\"ok\":true,\"ai\":" + !Secrets.key().isEmpty() + ",\"standalone\":true}");
            if (path.equals("/api/emaktab/status")) return json(200, "{\"officialApi\":false,\"note\":\"Official eMaktab API access has not been granted yet. Use file import.\"}");
            return json(404, "{\"error\":\"NOT_FOUND\"}");
        }
        String rel = PAGES.get(path);
        if (rel == null) rel = path.replaceFirst("^/+", "");
        if (rel.contains("..")) return json(403, "{\"error\":\"FORBIDDEN\"}");
        byte[] body = asset(rel);
        if (body == null) {
            if (!rel.contains(".")) { rel = "index.html"; body = asset(rel); } // unknown page -> website
            if (body == null) return json(404, "{\"error\":\"NOT_FOUND\"}");
        }
        return respond(200, "OK", mime(rel), body);
    }

    // ---------- WebView clients ----------
    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if ("https".equals(u.getScheme()) && HOST.equals(u.getHost())) return serveLocal(u);
            return null; // fonts, robot server: normal network
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (HOST.equals(u.getHost())) return false;
            // the robot screen, wherever its link points (the school server, an old copied address):
            // shown inside the app from its own copy of the page, which talks to the server itself
            String p = u.getPath() == null ? "" : u.getPath();
            if (p.equals("/robot") || p.endsWith("/robot.html")) {
                String q = u.getEncodedQuery();
                view.loadUrl(ORIGIN + "/robot" + (q == null ? "" : "?" + q));
                return true;
            }
            try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException ignored) { }
            return true; // other sites open in the browser
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
            if (req.isForMainFrame() && !offline) showOffline();
        }
    }

    private void showOffline() {
        offline = true;
        String html = "<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'>"
                + "<body style='margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0b0d;color:#f4f4f5;font-family:system-ui;text-align:center;padding:24px'>"
                + "<div><h2>" + TextUtils.htmlEncode(getString(R.string.offline_title)) + "</h2>"
                + "<button style='padding:14px 28px;border-radius:14px;border:0;background:#e5262e;color:#fff;font-size:16px;font-weight:700' onclick='SAAndroid.retry()'>"
                + TextUtils.htmlEncode(getString(R.string.retry)) + "</button></div>";
        web.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = cb;
            Intent i = new Intent(Intent.ACTION_GET_CONTENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("*/*"); // CSV files have no reliable MIME type on Android
            try {
                startActivityForResult(Intent.createChooser(i, null), REQ_FILE);
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                return false;
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int req, int code, Intent data) {
        if (req == REQ_FILE) {
            if (fileCallback != null) fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(code, data));
            fileCallback = null;
            return;
        }
        if (req == REQ_SPEECH) {
            String text = "";
            if (code == RESULT_OK && data != null) {
                ArrayList<String> r = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (r != null && !r.isEmpty()) text = r.get(0);
            }
            web.evaluateJavascript("window.__saSpeech && window.__saSpeech(" + JSONObject.quote(text) + ")", null);
            return;
        }
        super.onActivityResult(req, code, data);
    }

    // ---------- Gemini (same behaviour as server.js askGemini) ----------
    private static JSONObject result(int status, JSONObject data) {
        JSONObject r = new JSONObject();
        try { r.put("status", status); r.put("data", data); } catch (Exception ignored) { }
        return r;
    }

    private static JSONObject error(int status, String code, String message) {
        JSONObject d = new JSONObject();
        try { d.put("error", code); if (message != null) d.put("message", message); } catch (Exception ignored) { }
        return result(status, d);
    }

    private static boolean canThink(String model) {
        return model.contains("2.5") || model.contains("latest");
    }

    private JSONObject chat(JSONObject p) {
        String key = Secrets.key();
        if (key.isEmpty()) return error(503, "AI_NOT_CONFIGURED", "No Gemini key in this build");
        try {
            // messages -> Gemini contents (last 24, non-empty)
            JSONArray msgs = p.optJSONArray("messages");
            List<JSONObject> kept = new ArrayList<>();
            if (msgs != null) for (int i = 0; i < msgs.length(); i++) {
                JSONObject m = msgs.optJSONObject(i);
                if (m == null || !(m.opt("content") instanceof String) || m.optString("content").trim().isEmpty()) continue;
                kept.add(m);
            }
            if (kept.isEmpty()) return error(400, "EMPTY", null);
            JSONArray contents = new JSONArray();
            for (JSONObject m : kept.subList(Math.max(0, kept.size() - 24), kept.size())) {
                String text = m.optString("content");
                if (text.length() > 16000) text = text.substring(0, 16000);
                contents.put(new JSONObject()
                        .put("role", "assistant".equals(m.optString("role")) ? "model" : "user")
                        .put("parts", new JSONArray().put(new JSONObject().put("text", text))));
            }
            double temp = p.has("temperature") && !p.isNull("temperature") ? p.optDouble("temperature", 0.7) : 0.7;
            temp = Math.max(0, Math.min(1.5, temp));
            boolean asJson = p.optBoolean("json", false);
            String system = p.isNull("system") ? "" : p.optString("system", "");

            LinkedHashSet<String> models = new LinkedHashSet<>();
            if (!Secrets.model().isEmpty()) models.add(Secrets.model());
            models.add("gemini-2.5-flash");
            models.add("gemini-flash-latest");
            List<String[]> routes = new ArrayList<>();
            String preferred = prefs.getString(KEY_ROUTE, "");
            for (String prov : new String[]{"gl", "vertex"}) for (String model : models) {
                String[] r = {prov, model};
                if ((prov + "|" + model).equals(preferred)) routes.add(0, r); else routes.add(r);
            }

            String lastMsg = null;
            boolean lastConfig = true; // a "config" error (400/401/403/404 from a fallback route) never hides a real one
            boolean anyReached = false;
            for (String[] route : routes) for (int attempt = 0; attempt < 2; attempt++) {
                JSONObject gen = new JSONObject().put("temperature", temp).put("maxOutputTokens", 8192);
                if (asJson) gen.put("responseMimeType", "application/json");
                if (canThink(route[1])) gen.put("thinkingConfig", new JSONObject().put("thinkingBudget", THINKING_BUDGET));
                JSONObject body = new JSONObject().put("contents", contents).put("generationConfig", gen);
                if (!system.trim().isEmpty()) body.put("systemInstruction", new JSONObject().put("parts",
                        new JSONArray().put(new JSONObject().put("text", system.length() > 20000 ? system.substring(0, 20000) : system))));
                String url = "gl".equals(route[0])
                        ? "https://generativelanguage.googleapis.com/v1beta/models/" + route[1] + ":generateContent"
                        : "https://aiplatform.googleapis.com/v1/publishers/google/models/" + route[1] + ":generateContent";

                int code;
                JSONObject data;
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) URI.create(url).toURL().openConnection();
                    c.setRequestMethod("POST");
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(90000);
                    c.setDoOutput(true);
                    c.setRequestProperty("content-type", "application/json");
                    c.setRequestProperty("x-goog-api-key", key);
                    try (OutputStream os = c.getOutputStream()) { os.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
                    code = c.getResponseCode();
                    InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
                    String raw = "";
                    if (in != null) {
                        ByteArrayOutputStream out = new ByteArrayOutputStream();
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                        in.close();
                        raw = out.toString("UTF-8");
                    }
                    try { data = new JSONObject(raw); } catch (Exception e) { data = new JSONObject(); }
                    anyReached = true;
                } catch (UnknownHostException e) {
                    break; // no internet (or DNS): try the next route, report offline if none works
                } catch (SocketTimeoutException e) {
                    anyReached = true;
                    if (lastMsg == null || lastConfig) { lastMsg = "AI timeout"; lastConfig = false; }
                    break;
                } catch (IOException e) {
                    if (lastMsg == null || lastConfig) { lastMsg = "Network error: " + e.getMessage(); lastConfig = false; }
                    break;
                } finally {
                    if (c != null) c.disconnect();
                }

                if (code >= 200 && code < 300) {
                    JSONArray cands = data.optJSONArray("candidates");
                    JSONObject cand = cands != null ? cands.optJSONObject(0) : null;
                    StringBuilder sb = new StringBuilder();
                    JSONArray parts = cand != null && cand.optJSONObject("content") != null ? cand.optJSONObject("content").optJSONArray("parts") : null;
                    if (parts != null) for (int i = 0; i < parts.length(); i++) {
                        JSONObject part = parts.optJSONObject(i);
                        if (part == null || part.optBoolean("thought", false)) continue;
                        sb.append(part.optString("text", ""));
                    }
                    prefs.edit().putString(KEY_ROUTE, route[0] + "|" + route[1]).apply();
                    String text = sb.toString().trim();
                    if (text.isEmpty()) return error(422, "AI_EMPTY",
                            cand != null && "SAFETY".equals(cand.optString("finishReason")) ? "Blocked by safety filter" : "Empty answer");
                    return result(200, new JSONObject().put("text", text));
                }
                JSONObject err = data.optJSONObject("error");
                String msg = err != null ? err.optString("message", "HTTP " + code) : "HTTP " + code;
                boolean cfg = code == 400 || code == 401 || code == 403 || code == 404;
                if (lastMsg == null || lastConfig || !cfg) { lastMsg = msg; lastConfig = cfg; }
                if (code == 429) return error(429, "RATE_LIMIT", msg); // quota: no point trying more routes
                if ((code == 500 || code == 503) && attempt == 0) { try { Thread.sleep(1200); } catch (InterruptedException ie) { return error(504, "AI_ERROR", "Cancelled"); } continue; }
                break;
            }
            if (!anyReached) return error(0, "OFFLINE", null);
            return error(502, "AI_ERROR", lastMsg != null ? lastMsg : "AI request failed");
        } catch (Exception e) {
            return error(500, "AI_ERROR", e.getMessage());
        }
    }

    // ---------- Muhomor's voice (same as server.js speakGemini) ----------
    // Phones rarely have an Uzbek voice, so the app asks Gemini's speech models for natural audio.
    // Each model has its own free quota; a failure moves on to the next one.
    private static final String[] TTS_MODELS = {"gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts", "gemini-2.5-flash-preview-tts", "gemini-3.1-flash-tts-preview"};
    private static final String TTS_VOICE = "Charon";
    private int ttsModelAt = 0;
    // the free tier allows ~10 voice requests a day per model: a model that answered 429 is skipped
    // until Google says it resets, so nobody waits for a known "no"
    private final long[] ttsBlockedUntil = new long[TTS_MODELS.length];

    private static long retryMs(JSONObject data) {
        JSONObject err = data.optJSONObject("error");
        JSONArray details = err != null ? err.optJSONArray("details") : null;
        if (details != null) for (int i = 0; i < details.length(); i++) {
            JSONObject d = details.optJSONObject(i);
            String delay = d != null ? d.optString("retryDelay", "") : "";
            if (!delay.isEmpty()) {
                try { return Math.min((long) (Double.parseDouble(delay.replace("s", "")) * 1000), 6 * 3600_000L); } catch (NumberFormatException ignored) { }
            }
        }
        return 10 * 60_000L;
    }

    // the text goes in as it is: a style instruction in front of it gets read aloud or adds long pauses

    private static byte[] wavFromPcm(byte[] pcm, int rate) {
        java.nio.ByteBuffer h = java.nio.ByteBuffer.allocate(44).order(java.nio.ByteOrder.LITTLE_ENDIAN);
        h.put("RIFF".getBytes(StandardCharsets.US_ASCII)).putInt(36 + pcm.length).put("WAVEfmt ".getBytes(StandardCharsets.US_ASCII))
                .putInt(16).putShort((short) 1).putShort((short) 1).putInt(rate).putInt(rate * 2).putShort((short) 2).putShort((short) 16)
                .put("data".getBytes(StandardCharsets.US_ASCII)).putInt(pcm.length);
        byte[] out = new byte[44 + pcm.length];
        System.arraycopy(h.array(), 0, out, 0, 44);
        System.arraycopy(pcm, 0, out, 44, pcm.length);
        return out;
    }

    /** { ok: true, mime, b64 } or { ok: false, message } */
    private JSONObject voice(String text, String lang) {
        JSONObject res = new JSONObject();
        try {
            String key = Secrets.key();
            if (key.isEmpty()) return res.put("ok", false).put("message", "No Gemini key in this build");
            text = text.replaceAll("\\s+", " ").trim();
            if (text.length() > 1500) text = text.substring(0, 1500);
            if (text.isEmpty()) return res.put("ok", false).put("message", "Empty");
            JSONObject body = new JSONObject()
                    .put("contents", new JSONArray().put(new JSONObject().put("parts", new JSONArray().put(new JSONObject().put("text", text)))))
                    .put("generationConfig", new JSONObject()
                            .put("responseModalities", new JSONArray().put("AUDIO"))
                            .put("speechConfig", new JSONObject().put("voiceConfig", new JSONObject().put("prebuiltVoiceConfig", new JSONObject().put("voiceName", TTS_VOICE)))));
            byte[] payload = body.toString().getBytes(StandardCharsets.UTF_8);
            String lastMsg = "Voice failed";
            for (int k = 0; k < TTS_MODELS.length; k++) {
                int i = (ttsModelAt + k) % TTS_MODELS.length;
                if (ttsBlockedUntil[i] > System.currentTimeMillis()) { lastMsg = "Voice quota used up for today"; continue; }
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) URI.create("https://generativelanguage.googleapis.com/v1beta/models/" + TTS_MODELS[i] + ":generateContent").toURL().openConnection();
                    c.setRequestMethod("POST");
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(45000);
                    c.setDoOutput(true);
                    c.setRequestProperty("content-type", "application/json");
                    c.setRequestProperty("x-goog-api-key", key);
                    try (OutputStream os = c.getOutputStream()) { os.write(payload); }
                    int code = c.getResponseCode();
                    InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
                    String raw = "";
                    if (in != null) {
                        ByteArrayOutputStream out = new ByteArrayOutputStream();
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                        in.close();
                        raw = out.toString("UTF-8");
                    }
                    JSONObject data;
                    try { data = new JSONObject(raw); } catch (Exception e) { data = new JSONObject(); }
                    JSONObject audio = null;
                    JSONArray cands = data.optJSONArray("candidates");
                    JSONObject content = cands != null && cands.optJSONObject(0) != null ? cands.optJSONObject(0).optJSONObject("content") : null;
                    JSONArray parts = content != null ? content.optJSONArray("parts") : null;
                    if (parts != null) for (int p = 0; p < parts.length() && audio == null; p++) {
                        JSONObject part = parts.optJSONObject(p);
                        if (part != null && part.optJSONObject("inlineData") != null) audio = part.optJSONObject("inlineData");
                    }
                    if (code >= 200 && code < 300 && audio != null && !audio.optString("data").isEmpty()) {
                        ttsModelAt = i;
                        String mime = audio.optString("mimeType", "");
                        if (mime.toLowerCase(Locale.ROOT).contains("wav")) return res.put("ok", true).put("mime", "audio/wav").put("b64", audio.optString("data"));
                        int rate = 24000;
                        java.util.regex.Matcher m = java.util.regex.Pattern.compile("rate=(\\d+)").matcher(mime);
                        if (m.find()) rate = Integer.parseInt(m.group(1));
                        byte[] wav = wavFromPcm(Base64.decode(audio.optString("data"), Base64.DEFAULT), rate);
                        return res.put("ok", true).put("mime", "audio/wav").put("b64", Base64.encodeToString(wav, Base64.NO_WRAP));
                    }
                    JSONObject err = data.optJSONObject("error");
                    lastMsg = err != null ? err.optString("message", "HTTP " + code) : "HTTP " + code;
                    if (code == 429) ttsBlockedUntil[i] = System.currentTimeMillis() + retryMs(data);
                } catch (UnknownHostException e) {
                    return res.put("ok", false).put("message", "offline");
                } catch (IOException e) {
                    lastMsg = "Network error: " + e.getMessage();
                } finally {
                    if (c != null) c.disconnect();
                }
            }
            return res.put("ok", false).put("message", lastMsg);
        } catch (Exception e) {
            try { return res.put("ok", false).put("message", String.valueOf(e.getMessage())); } catch (Exception ignored) { return res; }
        }
    }

    // ---------- bridge for the web app ----------
    private class Bridge {
        @JavascriptInterface
        public boolean isStandalone() { return true; }

        @JavascriptInterface
        public String getServer() { return server(); }

        @JavascriptInterface
        public void changeServer() { runOnUiThread(MainActivity.this::askServer); }

        @JavascriptInterface
        public void retry() { runOnUiThread(MainActivity.this::loadApp); }

        @JavascriptInterface
        public void chat(String payload, String id) {
            ai.execute(() -> {
                JSONObject res;
                try { res = MainActivity.this.chat(new JSONObject(payload)); } catch (Exception e) { res = error(400, "BAD_REQUEST", e.getMessage()); }
                final String js = "window.__saAI && window.__saAI(" + JSONObject.quote(id) + "," + res + ")";
                runOnUiThread(() -> { if (!isDestroyed()) web.evaluateJavascript(js, null); });
            });
        }

        @JavascriptInterface
        public void voice(String text, String lang, String id) {
            ai.execute(() -> {
                JSONObject res = MainActivity.this.voice(text == null ? "" : text, lang);
                final String js = "window.__saVoice && window.__saVoice(" + JSONObject.quote(id) + "," + res + ")";
                runOnUiThread(() -> { if (!isDestroyed()) web.evaluateJavascript(js, null); });
            });
        }

        @JavascriptInterface
        public void speak(String text, String lang) { runOnUiThread(() -> speakNow(text, lang)); }

        @JavascriptInterface
        public void stopSpeaking() { runOnUiThread(() -> { pendingText = null; if (tts != null) tts.stop(); }); }

        @JavascriptInterface
        public void copy(String text) {
            runOnUiThread(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("School AI", text));
            });
        }

        @JavascriptInterface
        public void saveFile(String name, String text, String mime) {
            final String safe = name.replaceAll("[^A-Za-z0-9._-]", "_");
            ai.execute(() -> {
                boolean ok = writeDownload(safe, text.getBytes(StandardCharsets.UTF_8), mime == null || mime.isEmpty() ? "text/plain" : mime);
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        ok ? getString(R.string.saved_to, safe) : getString(R.string.save_failed), Toast.LENGTH_LONG).show());
            });
        }

        @JavascriptInterface
        public void printHtml(String title, String html) {
            runOnUiThread(() -> {
                printView = new WebView(MainActivity.this);
                printView.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView view, String url) {
                        PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
                        if (pm != null) pm.print(title, view.createPrintDocumentAdapter(title), new PrintAttributes.Builder().build());
                    }
                });
                printView.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
            });
        }

        @JavascriptInterface
        public void listen(String lang) { runOnUiThread(() -> listenNow(lang)); }

        @JavascriptInterface
        public void stopListening() { runOnUiThread(() -> { if (recognizer != null) recognizer.stopListening(); }); }
    }

    // ---------- voice questions, heard inside the app ----------
    // SpeechRecognizer listens without leaving the app: no Google pop-up, and the words appear in
    // the question box as they are spoken (window.__saSpeechPartial), then the final text goes to
    // window.__saSpeech(text, error). The system dialog is kept only for phones without a recogniser.
    private void js(String code) { if (!isDestroyed()) web.evaluateJavascript(code, null); }

    private void listenNow(String lang) {
        listenLang = lang == null ? "" : lang;
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { listenDialog(listenLang); return; }
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC);
            return; // continues in onRequestPermissionsResult
        }
        if (recognizer == null) {
            recognizer = SpeechRecognizer.createSpeechRecognizer(this);
            recognizer.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle b) { }
                @Override public void onBeginningOfSpeech() { }
                @Override public void onRmsChanged(float v) { }
                @Override public void onBufferReceived(byte[] b) { }
                @Override public void onEndOfSpeech() { }
                @Override public void onEvent(int type, Bundle b) { }
                @Override public void onPartialResults(Bundle r) {
                    String t = firstResult(r);
                    if (!t.isEmpty()) js("window.__saSpeechPartial && window.__saSpeechPartial(" + JSONObject.quote(t) + ")");
                }
                @Override public void onResults(Bundle r) {
                    js("window.__saSpeech && window.__saSpeech(" + JSONObject.quote(firstResult(r)) + ",0)");
                }
                @Override public void onError(int error) {
                    // 12/13: this language isn't available in the in-app recogniser: try the system dialog
                    if (error == 12 || error == 13) { listenDialog(listenLang); return; }
                    js("window.__saSpeech && window.__saSpeech(''," + error + ")");
                }
            });
        }
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        if (!listenLang.isEmpty()) i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, listenLang);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
        recognizer.startListening(i);
    }

    private static String firstResult(Bundle r) {
        ArrayList<String> list = r == null ? null : r.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return list != null && !list.isEmpty() && list.get(0) != null ? list.get(0) : "";
    }

    private void listenDialog(String lang) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        if (lang != null && !lang.isEmpty()) i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, getString(R.string.speak_now));
        try {
            startActivityForResult(i, REQ_SPEECH);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, R.string.no_speech, Toast.LENGTH_LONG).show();
            js("window.__saSpeech && window.__saSpeech('',-1)");
        }
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] results) {
        if (req == REQ_MIC) {
            if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) listenNow(listenLang);
            else js("window.__saSpeech && window.__saSpeech('',9)"); // 9 = no microphone permission
            return;
        }
        super.onRequestPermissionsResult(req, perms, results);
    }

    private boolean writeDownload(String name, byte[] bytes, String mime) {
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
                cv.put(MediaStore.Downloads.MIME_TYPE, mime);
                cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                if (uri == null) return false;
                try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                    if (os == null) return false;
                    os.write(bytes);
                }
            } else {
                File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (dir == null) return false;
                dir.mkdirs();
                try (FileOutputStream os = new FileOutputStream(new File(dir, name))) { os.write(bytes); }
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    // ---------- lifecycle ----------
    @Override
    @SuppressWarnings("deprecation") // still the simplest back hook that works on Android 7-14
    public void onBackPressed() {
        if (offline) { super.onBackPressed(); return; }
        // the page first closes whatever is open on top (dialog, side menu, chat history)
        web.evaluateJavascript("(window.__saBack && window.__saBack()) ? 1 : 0", v -> {
            if ("1".equals(v)) return;
            if (web.canGoBack()) web.goBack();
            else finish();
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onResume() { super.onResume(); web.onResume(); }

    @Override
    protected void onPause() { web.onPause(); super.onPause(); }

    @Override
    protected void onDestroy() {
        if (serverDialog != null) serverDialog.dismiss();
        ai.shutdownNow();
        if (tts != null) tts.shutdown();
        if (recognizer != null) recognizer.destroy();
        web.destroy();
        super.onDestroy();
    }
}
