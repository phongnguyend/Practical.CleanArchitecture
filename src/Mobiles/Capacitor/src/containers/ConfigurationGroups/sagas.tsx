import { put, takeEvery } from "redux-saga/effects";
import axios from "./axios";

import * as actionTypes from "./actionTypes";
import * as actions from "./actions";

export function* fetchConfigurationEntriesSaga(
  action: any,
): Generator<any, any, any> {
  yield put(actions.fetchConfigurationEntriesStart());
  try {
    if (!action.groupId) {
      yield put(actions.fetchConfigurationEntriesSuccess([]));
      return;
    }
    const response = yield axios.get(`${action.groupId}/entries`);
    const fetchedConfigurationEntries = response.data;
    yield put(
      actions.fetchConfigurationEntriesSuccess(fetchedConfigurationEntries),
    );
  } catch (error) {
    yield put(actions.fetchConfigurationEntriesFail(error));
  }
}

export function* fetchConfigurationEntrySaga(
  action: any,
): Generator<any, any, any> {
  yield put(actions.fetchConfigurationEntryStart());
  try {
    const response = yield axios.get(`${action.groupId}/entries/${action.id}`);
    const fetchedConfigurationEntry = response.data;
    yield put(
      actions.fetchConfigurationEntrySuccess(fetchedConfigurationEntry),
    );
  } catch (error) {
    yield put(actions.fetchConfigurationEntryFail(error));
  }
}

export function* saveConfigurationEntrySaga(
  action: any,
): Generator<any, any, any> {
  yield put(actions.saveConfigurationEntryStart());
  try {
    const { id, ...configurationEntryWithoutId } = action.configurationEntry;
    const response = id
      ? yield axios.put(`${action.configurationEntry.groupId}/entries/${id}`, action.configurationEntry)
      : yield axios.post(`${action.configurationEntry.groupId}/entries`, configurationEntryWithoutId);
    const configurationEntry = response.data;
    yield put(actions.saveConfigurationEntrySuccess(configurationEntry));
    yield put(actions.fetchConfigurationEntries(action.configurationEntry.groupId));
  } catch (error) {
    console.log(error);
    yield put(actions.saveConfigurationEntryFail(error));
  }
}

export function* deleteConfigurationEntrySaga(
  action: any,
): Generator<any, any, any> {
  yield put(actions.deleteConfigurationEntryStart());
  try {
    const response = yield axios.delete(
      `${action.configurationEntry.groupId}/entries/${action.configurationEntry.id}`,
    );
    yield put(
      actions.deleteConfigurationEntrySuccess(action.configurationEntry),
    );
    yield put(actions.fetchConfigurationEntries(action.configurationEntry.groupId));
  } catch (error) {
    console.log(error);
    yield put(actions.deleteConfigurationEntryFail(error));
  }
}

export function* watchConfigurationEntry(): Generator<any, any, any> {
  yield takeEvery(
    actionTypes.FETCH_CONFIGURATION_ENTRIES,
    fetchConfigurationEntriesSaga,
  );
  yield takeEvery(
    actionTypes.FETCH_CONFIGURATION_ENTRY,
    fetchConfigurationEntrySaga,
  );
  yield takeEvery(
    actionTypes.SAVE_CONFIGURATION_ENTRY,
    saveConfigurationEntrySaga,
  );
  yield takeEvery(
    actionTypes.DELETE_CONFIGURATION_ENTRY,
    deleteConfigurationEntrySaga,
  );
}
