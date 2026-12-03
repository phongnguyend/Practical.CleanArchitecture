import type productReducer from "../containers/Products/reducer";
import type userReducer from "../containers/Users/reducer";
import type configurationEntryReducer from "../containers/ConfigurationGroups/reducer";
export type RootState = {
  product: ReturnType<typeof productReducer>;
  user: ReturnType<typeof userReducer>;
  configurationEntry: ReturnType<typeof configurationEntryReducer>;
};
