package com.classifiedads.mobile.uitests.features.users;

import com.classifiedads.mobile.uitests.support.MobileUiTestSupport;
import org.junit.Test;

public abstract class UsersUiTests extends MobileUiTestSupport {
    protected UsersUiTests(String app, String packageName, String activity) {
        super(app, packageName, activity);
    }

    @Test
    public void userRequiresUsername() {
        openRecordList("Users");
        requiredField("Add new", "Username is required.");
    }
}
