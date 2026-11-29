package com.fhm.radiosphere;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Decides whether the raw title sent by a station is a real song worth showing
 * in the notification, on the lock screen and in Android Auto.
 *
 * Mirror of src/lib/songTitle.ts (cleanSongTitle): both sides must agree,
 * change them together and keep src/test/songTitle.test.ts.
 */
final class SongTitleCleaner {

    private static final int MAX_LENGTH = 150;

    private static final Set<String> FILLER = new HashSet<>(Arrays.asList(
        "ad", "ads", "adbreak", "advert", "advertisement", "advertising", "commercial", "commercialbreak",
        "jingle", "jingles", "pub", "publicite", "werbung", "reklame", "spot", "spotblock", "promo",
        "unknown", "untitled", "notitle", "na", "live", "onair", "stationid", "nowplaying", "radio",
        "stream", "livestream", "nometadata", "null", "undefined"
    ));

    private static final Pattern CONTROL = Pattern.compile("[\\x00-\\x1f\\x7f]");
    private static final Pattern SPACES = Pattern.compile("\\s+");
    private static final Pattern ACCENTS = Pattern.compile("[\\u0300-\\u036f]");
    private static final Pattern NOT_ALNUM = Pattern.compile("[^\\p{L}\\p{N}]+");
    private static final Pattern URL_PREFIX = Pattern.compile("^(https?://|www\\.).*", Pattern.CASE_INSENSITIVE);
    private static final Pattern DOMAIN = Pattern.compile(
        "^[a-z0-9-]+(\\.[a-z0-9-]+)*\\.[a-z]{2,6}(/\\S*)?$", Pattern.CASE_INSENSITIVE);
    private static final Pattern HAS_SPACE = Pattern.compile("\\s");
    private static final Pattern ARTIST_TITLE = Pattern.compile("^(.*?)\\s+[-\\u2013\\u2014]\\s+(.+)$");

    private SongTitleCleaner() {}

    private static String normalize(String value) {
        if (value == null) return "";
        String s = Normalizer.normalize(value.toLowerCase(Locale.ROOT), Normalizer.Form.NFD);
        s = ACCENTS.matcher(s).replaceAll("");
        return NOT_ALNUM.matcher(s).replaceAll("");
    }

    private static boolean looksLikeUrl(String value) {
        if (URL_PREFIX.matcher(value).matches()) return true;
        return !HAS_SPACE.matcher(value).find() && DOMAIN.matcher(value).matches();
    }

    /** Returns "Artist - Title" (with an en dash), the title alone, or "" when there is nothing to show. */
    static String clean(String raw, String stationName) {
        if (raw == null) return "";
        String text = CONTROL.matcher(raw).replaceAll(" ");
        text = SPACES.matcher(text).replaceAll(" ").trim();
        if (text.length() > MAX_LENGTH) text = text.substring(0, MAX_LENGTH).trim();
        if (text.length() < 3) return "";
        // Ad-server payloads such as: text="Spot Block" song_spot="T"
        if (text.contains("=\"")) return "";
        if (looksLikeUrl(text)) return "";

        String whole = normalize(text);
        if (whole.length() < 2) return "";
        String station = normalize(stationName);
        if (FILLER.contains(whole)) return "";
        if (!station.isEmpty() && whole.equals(station)) return "";

        Matcher m = ARTIST_TITLE.matcher(text);
        if (!m.matches()) return text;

        String artist = m.group(1).trim();
        String title = m.group(2).trim();
        String a = normalize(artist);
        String t = normalize(title);
        if (!station.isEmpty() && (a.equals(station) || t.equals(station))) return "";
        if (FILLER.contains(a) || FILLER.contains(t)) return "";
        if (t.isEmpty()) return "";
        if (a.isEmpty()) return title;
        return artist + " \u2013 " + title;
    }
}
