import { initializeSentry } from "./core/diagnostics/sentry";
initializeSentry();
import React from "react";
import ErrorBoundary from "./components/ErrorBoundary";
import { initializeCrashlytics } from "./core/diagnostics/crashlytics";
initializeCrashlytics();
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { configureStore, combineReducers } from "@reduxjs/toolkit";
import createSagaMiddleware from "redux-saga";

import "./index.css";
import App from "./App";
import { loadUser, isAuthenticated } from "./containers/Auth/authService";
import authReducer from "./containers/Auth/reducer";
import configurationEntryReducer from "./containers/ConfigurationGroups/reducer";
import { watchConfigurationEntry } from "./containers/ConfigurationGroups/sagas";
import productReducer from "./containers/Products/reducer";
import { watchProduct } from "./containers/Products/sagas";
import userReducer from "./containers/Users/reducer";
import { watchUser } from "./containers/Users/sagas";

const rootReducer = combineReducers({
  auth: authReducer,
  configurationEntry: configurationEntryReducer,
  product: productReducer,
  user: userReducer,
});

const sagaMiddleware = createSagaMiddleware();

const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({ thunk: false }).concat(sagaMiddleware),
  devTools: process.env.NODE_ENV == "development",
});

sagaMiddleware.run(watchConfigurationEntry);
sagaMiddleware.run(watchProduct);
sagaMiddleware.run(watchUser);

loadUser()
  .catch(() => null)
  .then((user) => {
    if (isAuthenticated()) {
      store.dispatch({
        type: "LOGIN",
        user: {
          access_token: user!.access_token,
          expires_in: user!.expires_in,
        },
      });
    }

    const container = document.getElementById("root");
    const root = createRoot(container!);
    root.render(
      <React.StrictMode>
        <Provider store={store}>
          <BrowserRouter>
            <ErrorBoundary>
              <App />
            </ErrorBoundary>
          </BrowserRouter>
        </Provider>
      </React.StrictMode>,
    );
  });
