import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";

import { IConfigurationEntry } from "./configuration-entry";
import { environment } from "../../environments/environment";
import { Observable } from "rxjs";

@Injectable({
  providedIn: "root",
})
export class ConfigurationEntriesService {
  private url = environment.ResourceServer.Endpoint + "configurationgroups";

  constructor(private http: HttpClient) {}

  getGroups() {
    return this.http.get<{ id: string; name: string }[]>(this.url);
  }
  saveGroup(id: string, name: string) {
    return id
      ? this.http.put<{ id: string; name: string }>(this.url + "/" + id, { name })
      : this.http.post<{ id: string; name: string }>(this.url, { name });
  }
  deleteGroup(id: string) {
    return this.http.delete(this.url + "/" + id);
  }

  getConfigurationEntries(groupId: string): Observable<IConfigurationEntry[]> {
    return this.http.get<IConfigurationEntry[]>(`${this.url}/${groupId}/entries`);
  }

  getConfigurationEntry(groupId: string, id: string): Observable<IConfigurationEntry | undefined> {
    return this.http.get<IConfigurationEntry>(`${this.url}/${groupId}/entries/${id}`);
  }

  addConfigurationEntry(entry: IConfigurationEntry): Observable<IConfigurationEntry | undefined> {
    return this.http.post<IConfigurationEntry>(`${this.url}/${entry.groupId}/entries`, entry);
  }

  updateConfigurationEntry(
    entry: IConfigurationEntry
  ): Observable<IConfigurationEntry | undefined> {
    return this.http.put<IConfigurationEntry>(`${this.url}/${entry.groupId}/entries/${entry.id}`, entry);
  }

  deleteConfigurationEntry(
    entry: IConfigurationEntry
  ): Observable<IConfigurationEntry | undefined> {
    return this.http.delete<IConfigurationEntry>(`${this.url}/${entry.groupId}/entries/${entry.id}`);
  }

  exportAsExcel(groupId: string) {
    return this.http.get(`${this.url}/${groupId}/entries/ExportAsExcel`, { responseType: "blob" });
  }

  importExcelFile(file: File, groupId: string): Observable<IConfigurationEntry[] | undefined> {
    const formData: FormData = new FormData();
    formData.append("formFile", file);
    return this.http.post<IConfigurationEntry[]>(
      `${this.url}/${groupId}/entries/ImportExcel`,
      formData
    );
  }
}
