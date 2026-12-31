package com.classifiedads.mobile.uitests.features.files;

import com.classifiedads.mobile.uitests.support.MobileUiTestSupport;
import org.junit.Test;

public abstract class FilesUiTests extends MobileUiTestSupport {
    protected FilesUiTests(String app, String packageName, String activity) {
        super(app, packageName, activity);
    }

    @Test
    public void uploadRequiresName() {
        openRecordList("Files");
        assertFloatingCreate("Upload file");
        requiredField("Upload file", "Name is required.");
        assertFloatingCreate("Upload file");
    }
}
