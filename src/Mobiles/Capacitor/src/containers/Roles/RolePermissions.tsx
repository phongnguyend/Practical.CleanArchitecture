"use client";
import { useState } from "react";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import rolesApi from "./axios";
import "./RolePermissions.css";

type Group = { name: string; permissions: { key: string; label: string }[] };
type Grants = { groups: Group[]; permissions: string[] };

export function RolePermissions({ roleId }: { roleId: string }) {
  const [grants, setGrants] = useState<Grants>();
  const [selected, setSelected] = useState(new Set<string>());
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const path = `${roleId}/permissions`;
  const dirty = grants && (selected.size !== grants.permissions.length || grants.permissions.some(key => !selected.has(key)));

  const search = query.trim().toLowerCase();
  const groups = grants?.groups.map(group => ({
    ...group,
    visible: group.permissions.filter(item => (group.name + " " + item.label).toLowerCase().includes(search)),
  })).filter(group => group.visible.length > 0);

  async function load() {
    setBusy(true);
    setMessage("");
    try {
      const { data } = await rolesApi.get<Grants>(path);
      setSelected(new Set(data.permissions));
      setGrants(data);
    } catch {
      setMessage("Unable to load permissions. Check your access and try again.");
    } finally {
      setBusy(false);
    }
  }

  function toggle(keys: string[], checked: boolean) {
    const next = new Set(selected);
    for (const key of keys) {
      if (checked) {
        next.add(key);
      } else {
        next.delete(key);
      }
    }
    setSelected(next);
    setMessage("");
  }

  async function save() {
    if (!grants || busy) {
      return;
    }
    setBusy(true);
    setMessage("");
    const permissions = Array.from(selected);
    try {
      await rolesApi.put(path, { permissions, expectedPermissions: grants.permissions });
      setGrants({ ...grants, permissions });
      setMessage("Permissions saved.");
    } catch {
      setMessage("Unable to save permissions. Reload permissions and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="role-permissions" aria-label="Role permissions">
      <div className="permission-actions">
        <h2 className="h5 mb-0 me-auto">Permissions</h2>
        <button type="button" className="btn btn-outline-secondary" disabled={busy || dirty} onClick={load}>
          <ActionIcon action={grants ? "refresh" : "roles"} />{grants ? "Reload permissions" : "Manage permissions"}
        </button>
      </div>
      {grants && (
        <>
          <div className="permission-tools">
            <input type="search" className="form-control" aria-label="Filter permissions" placeholder="Find a group or permission"
              value={query} onChange={event => setQuery(event.target.value)} />
          </div>
          {groups?.length === 0 && <p>No matching permissions.</p>}
          <div className="permission-grid">
            {groups?.map(group => {
              const keys = group.visible.map(item => item.key);
              const count = group.permissions.filter(item => selected.has(item.key)).length;
              return (
                <fieldset key={group.name} disabled={busy}>
                  <legend>{group.name}<span className="permission-count" aria-hidden="true">{count} / {group.permissions.length}</span></legend>
                  <label className="fw-semibold">
                    <input type="checkbox" checked={keys.every(key => selected.has(key))}
                      onChange={e => toggle(keys, e.target.checked)} /> {keys.length === group.permissions.length ? "Select all" : "Select matches"}
                  </label>
                  {group.visible.map(item => (
                    <label key={item.key}>
                      <input type="checkbox" aria-label={item.label} checked={selected.has(item.key)}
                        onChange={e => toggle([item.key], e.target.checked)} /> {item.label}
                    </label>
                  ))}
                </fieldset>
              );
            })}
          </div>
          <div className="permission-actions permission-footer">
            <span className="permission-count">{`${selected.size} selected`}</span>
            <span className="me-auto">{dirty ? "Unsaved changes" : "No pending changes"}</span>
            {dirty && (
              <button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={() => {
                setSelected(new Set(grants.permissions));
                setMessage("");
              }}>
                <ActionIcon action="cancel" />Discard changes
              </button>
            )}
            <button type="button" className="btn btn-primary" disabled={busy || !dirty} onClick={save}>
              <ActionIcon action="save" />Save permissions
            </button>
          </div>
        </>
      )}
      <p role="status" className="mb-0 mt-2">{busy ? "Please wait..." : message}</p>
    </section>
  );
}
