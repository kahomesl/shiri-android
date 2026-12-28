package cn.shiri.app;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Device-local compatibility for Huawei's legacy Android widget host. */
final class HuaweiLayout {
    static final int EXCLUDED = -1, MANUAL = 0, AUTOMATIC = 1;
    private static final Pattern RELEASE = Pattern.compile(
            "(?:^|\\s|HarmonyOS[ _-]?)(?:10)?([2-9])\\.(\\d{1,2})(?:\\.\\d+\\.\\d+(?=\\D|$)|$)", Pattern.CASE_INSENSITIVE);

    // Android SDK level does not identify the HarmonyOS release. Some older
    // devices retain an Android/EMUI build string after updating to HarmonyOS.
    static int detect(String manufacturer, String brand, String display, String incremental) {
        if (!"HUAWEI".equalsIgnoreCase(manufacturer) || !"HUAWEI".equalsIgnoreCase(brand))
            return EXCLUDED;
        int result = MANUAL;
        for (String build : new String[]{display, incremental}) {
            if (build.toUpperCase(java.util.Locale.ROOT).contains("HARMONYOS NEXT")) return EXCLUDED;
            Matcher m = RELEASE.matcher(build);
            if (!m.find()) continue;
            int major = Integer.parseInt(m.group(1));
            int minor = Integer.parseInt(m.group(2));
            if (major > 4 || major == 4 && minor > 2) return EXCLUDED;
            result = AUTOMATIC;
        }
        return result;
    }

    // Prefer a usable opposite bound over a generic size when a launcher
    // supplies just one side of the min/max pair. Ignore impossible values.
    static int dimension(int preferred, int other, int fallback) {
        if (preferred >= 24 && preferred <= 1000) return preferred;
        if (other >= 24 && other <= 1000) return other;
        return fallback;
    }

    // Give tall cells more room for titles and short cells more room for each line.
    static int sixTop(int height) {
        return Math.max(11, Math.min(18, Math.round(height*.1f)));
    }
}
