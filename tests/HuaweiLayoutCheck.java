package cn.shiri.app;

public class HuaweiLayoutCheck {
    static int hw(String display,String incremental) {
        return HuaweiLayout.detect("HUAWEI","Huawei",display,incremental);
    }

    public static void main(String[] args) {
        // Android SDK levels and user-visible HarmonyOS versions are independent.
        assert hw("ANG-AN00 4.2.0.120(C00E100R10P5)", "104.2.0.120C00") == 1;
        assert hw("HarmonyOS 3.0.0.212","") == 1;
        assert hw("HarmonyOS 4.2","") == 1;
        assert hw("HarmonyOS 4.3","") == -1;
        assert hw("HarmonyOS NEXT","104.2.0.120C00") == -1;
        assert hw("unavailable","102.0.0.255C00") == 1;
        assert hw("unknown","104.3.0.126SP7C00") == -1;
        assert hw("CLS-AL00 4.3.0.126(SP7C00E126R4P4)","") == -1;
        assert hw("HarmonyOS 5.0.0.112","") == -1;
        assert hw("display 4.2.0.120","104.3.0.001C00") == -1;
        assert hw("old 10.1.0.153","unknown") == 0;
        assert hw("unknown", "unknown") == 0;
        for (String other : new String[]{"samsung","HONOR","Google",""}) {
            assert HuaweiLayout.detect(other,other,"4.2.0.120","104.2.0.120C00") == -1;
            assert HuaweiLayout.detect(other,"HUAWEI","4.2.0.120","") == -1;
            assert HuaweiLayout.detect("HUAWEI",other,"4.2.0.120","") == -1;
        }
        assert HuaweiLayout.dimension(125,250,0) == 125;
        assert HuaweiLayout.dimension(0,131,0) == 131;
        assert HuaweiLayout.dimension(12,152,0) == 152;
        assert HuaweiLayout.dimension(0,Integer.MAX_VALUE,130) == 130;
        assert HuaweiLayout.sixTop(110) == 11;
        assert HuaweiLayout.sixTop(185) == 18;
        assert HuaweiLayout.sixTop(100) == 11;
    }
}
