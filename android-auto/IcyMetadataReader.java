package com.fhm.radiosphere;

import android.util.Log;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetSocketAddress;
import java.net.ProtocolException;
import java.net.Socket;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/**
 * Reads the song title a station sends inside its stream (ICY metadata).
 *
 * Used while the WebView plays the audio: the WebView cannot see these titles, so the
 * playback service opens a short second connection, reads the first metadata block,
 * closes it, and tries again a little later. Nothing is played or stored from it.
 *
 * Stops by itself for stations that send no titles (no icy-metaint header, HLS, playlists).
 */
final class IcyMetadataReader {

    interface Listener {
        /** Called on the reader thread with the raw title ("" when the station sent an empty one). */
        void onStreamTitle(String streamUrl, String rawTitle);
    }

    private static final String TAG = "IcyMetadataReader";
    private static final long POLL_INTERVAL_MS = 20000L;
    private static final int TIMEOUT_MS = 8000;
    private static final int MAX_REDIRECTS = 5;
    private static final int MAX_META_INTERVAL = 262144;
    private static final int MAX_BLOCKS = 3;
    private static final int MAX_FAILURES = 3;
    private static final String USER_AGENT = "RadioSphere/1.0 (Android)";

    private static final int STATUS_OK = 0;
    private static final int STATUS_NO_TITLES = 1;
    private static final int STATUS_ERROR = 2;

    private static final class Result {
        final int status;
        final String title;
        Result(int status, String title) { this.status = status; this.title = title; }
    }

    private final Listener listener;
    private Thread thread;
    private volatile String activeUrl = "";
    private volatile int generation = 0;

    IcyMetadataReader(Listener listener) {
        this.listener = listener;
    }

    /** Starts reading titles for this stream; does nothing when it is already being read. */
    synchronized void start(final String streamUrl) {
        if (streamUrl == null || streamUrl.isEmpty()) {
            stop();
            return;
        }
        if (streamUrl.equals(activeUrl) && thread != null && thread.isAlive()) return;
        stop();
        activeUrl = streamUrl;
        final int gen = ++generation;
        thread = new Thread(new Runnable() {
            @Override
            public void run() {
                loop(streamUrl, gen);
            }
        }, "IcyMetadataReader");
        thread.setDaemon(true);
        thread.start();
    }

    synchronized void stop() {
        generation++;
        activeUrl = "";
        if (thread != null) thread.interrupt();
        thread = null;
    }

    private void loop(String streamUrl, int gen) {
        int failures = 0;
        while (gen == generation) {
            Result result;
            try {
                result = readOnce(streamUrl);
            } catch (Exception e) {
                Log.d(TAG, "read failed: " + e);
                result = new Result(STATUS_ERROR, "");
            }
            if (gen != generation) return;
            if (result.status == STATUS_NO_TITLES) {
                Log.d(TAG, "station sends no titles, stopping");
                return;
            }
            if (result.status == STATUS_OK) {
                failures = 0;
                listener.onStreamTitle(streamUrl, result.title);
            } else if (++failures >= MAX_FAILURES) {
                Log.d(TAG, "too many failures, stopping");
                return;
            }
            try {
                Thread.sleep(POLL_INTERVAL_MS);
            } catch (InterruptedException e) {
                return;
            }
        }
    }

    private Result readOnce(String streamUrl) throws IOException {
        String current = streamUrl;
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            String lower = current.toLowerCase(Locale.ROOT);
            if (lower.contains(".m3u8")) return new Result(STATUS_NO_TITLES, "");
            URL url = new URL(current);
            HttpURLConnection conn = null;
            try {
                conn = (HttpURLConnection) url.openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(TIMEOUT_MS);
                conn.setReadTimeout(TIMEOUT_MS);
                conn.setRequestProperty("Icy-MetaData", "1");
                conn.setRequestProperty("User-Agent", USER_AGENT);
                conn.setRequestProperty("Connection", "close");
                int code = conn.getResponseCode();
                if (code >= 300 && code < 400) {
                    String location = conn.getHeaderField("Location");
                    if (location == null || location.isEmpty()) return new Result(STATUS_ERROR, "");
                    current = new URL(url, location).toString();
                    continue;
                }
                if (code != 200) return new Result(STATUS_ERROR, "");
                String type = conn.getHeaderField("Content-Type");
                if (type != null) {
                    String t = type.toLowerCase(Locale.ROOT);
                    if (t.contains("mpegurl") || t.contains("scpls") || t.contains("text/")) {
                        return new Result(STATUS_NO_TITLES, "");
                    }
                }
                int metaInterval = parseInterval(conn.getHeaderField("icy-metaint"));
                if (metaInterval <= 0) return new Result(STATUS_NO_TITLES, "");
                return readTitle(new BufferedInputStream(conn.getInputStream()), metaInterval);
            } catch (ProtocolException e) {
                // Old Shoutcast servers answer "ICY 200 OK", which HttpURLConnection rejects.
                if ("http".equalsIgnoreCase(url.getProtocol())) return readOverSocket(url);
                return new Result(STATUS_ERROR, "");
            } finally {
                if (conn != null) conn.disconnect();
            }
        }
        return new Result(STATUS_ERROR, "");
    }

    /** Plain HTTP/1.0 request by hand, for servers answering with an "ICY 200 OK" status line. */
    private Result readOverSocket(URL url) throws IOException {
        Socket socket = new Socket();
        try {
            int port = url.getPort() > 0 ? url.getPort() : 80;
            socket.connect(new InetSocketAddress(url.getHost(), port), TIMEOUT_MS);
            socket.setSoTimeout(TIMEOUT_MS);
            String path = url.getFile() == null || url.getFile().isEmpty() ? "/" : url.getFile();
            String request = "GET " + path + " HTTP/1.0\r\n"
                + "Host: " + url.getHost() + "\r\n"
                + "User-Agent: " + USER_AGENT + "\r\n"
                + "Icy-MetaData: 1\r\n"
                + "Connection: close\r\n\r\n";
            OutputStream out = socket.getOutputStream();
            out.write(request.getBytes(StandardCharsets.ISO_8859_1));
            out.flush();

            InputStream in = new BufferedInputStream(socket.getInputStream());
            String statusLine = readLine(in);
            if (statusLine == null || !statusLine.contains(" 200")) return new Result(STATUS_ERROR, "");
            int metaInterval = 0;
            for (int i = 0; i < 64; i++) {
                String line = readLine(in);
                if (line == null) return new Result(STATUS_ERROR, "");
                if (line.isEmpty()) break;
                String lower = line.toLowerCase(Locale.ROOT);
                if (lower.startsWith("icy-metaint:")) {
                    metaInterval = parseInterval(line.substring("icy-metaint:".length()));
                }
            }
            if (metaInterval <= 0) return new Result(STATUS_NO_TITLES, "");
            return readTitle(in, metaInterval);
        } finally {
            try { socket.close(); } catch (IOException ignored) {}
        }
    }

    private static String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream line = new ByteArrayOutputStream();
        while (line.size() < 4096) {
            int b = in.read();
            if (b < 0) return line.size() > 0 ? line.toString("ISO-8859-1") : null;
            if (b == '\n') break;
            if (b != '\r') line.write(b);
        }
        return line.toString("ISO-8859-1");
    }

    private static int parseInterval(String value) {
        if (value == null) return 0;
        try {
            int n = Integer.parseInt(value.trim());
            return (n > 0 && n <= MAX_META_INTERVAL) ? n : 0;
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    /** Skips the audio up to the next metadata block and returns its StreamTitle. */
    private Result readTitle(InputStream in, int metaInterval) throws IOException {
        byte[] skip = new byte[8192];
        for (int block = 0; block < MAX_BLOCKS; block++) {
            int remaining = metaInterval;
            while (remaining > 0) {
                int n = in.read(skip, 0, Math.min(skip.length, remaining));
                if (n < 0) return new Result(STATUS_ERROR, "");
                remaining -= n;
            }
            int lengthByte = in.read();
            if (lengthByte < 0) return new Result(STATUS_ERROR, "");
            int length = lengthByte * 16;
            // An empty block means "unchanged": the next one may carry the title.
            if (length == 0) continue;
            byte[] meta = new byte[length];
            int read = 0;
            while (read < length) {
                int n = in.read(meta, read, length - read);
                if (n < 0) return new Result(STATUS_ERROR, "");
                read += n;
            }
            return new Result(STATUS_OK, extractTitle(decode(meta)));
        }
        return new Result(STATUS_OK, "");
    }

    private static String decode(byte[] bytes) {
        int end = bytes.length;
        while (end > 0 && bytes[end - 1] == 0) end--;
        try {
            return StandardCharsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(bytes, 0, end))
                .toString();
        } catch (CharacterCodingException e) {
            return new String(bytes, 0, end, StandardCharsets.ISO_8859_1);
        }
    }

    /** StreamTitle='Artist - Title';StreamUrl='...'; */
    private static String extractTitle(String meta) {
        String key = "StreamTitle='";
        int start = meta.indexOf(key);
        if (start < 0) return "";
        start += key.length();
        int end = meta.indexOf("';Stream", start);
        if (end < 0) end = meta.lastIndexOf("';");
        if (end < start) end = meta.length();
        return meta.substring(start, end).trim();
    }
}
