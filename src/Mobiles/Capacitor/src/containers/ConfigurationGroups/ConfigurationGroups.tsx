import { useEffect, useState } from "react";
import axios from "./axios";
import Modal from "../../components/Modal/Modal";
import PageHeader from "../../components/PageHeader/PageHeader";
import ActionGroup from "../../components/ActionGroup/ActionGroup";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import Pagination from "../../components/Pagination/Pagination";

export type ConfigurationGroup = { id: string; name: string };

export default function ConfigurationGroups({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string, groups: ConfigurationGroup[]) => void;
}) {
  const [groups, setGroups] = useState<ConfigurationGroup[]>([]);
  const [editing, setEditing] = useState<ConfigurationGroup | null>(null);
  const [removing, setRemoving] = useState<ConfigurationGroup | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const filtered = groups.filter((group) =>
    group.name.toLowerCase().includes(search.toLowerCase()),
  );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = async (selected = value) => {
    const { data } = await axios.get<ConfigurationGroup[]>("");
    setGroups(data);
    if (selected) {
      onChange(
        data.some((group) => group.id === selected) ? selected : "",
        data,
      );
    }
  };
  useEffect(() => {
    void load().catch(() => setError("Could not load configuration groups."));
  }, []);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing?.name.trim()) {
      setError("Group name is required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { data } = editing.id
        ? await axios.put(`${editing.id}`, { name: editing.name.trim() })
        : await axios.post("", { name: editing.name.trim() });
      await load();
      setEditing(null);
    } catch (failure: any) {
      setError(
        failure.response?.data?.message ??
          "Could not save configuration group.",
      );
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await axios.delete(`${removing?.id}`);
      await load("");
      setRemoving(null);
    } catch (failure: any) {
      setError(
        failure.response?.data?.message ??
          "Could not delete configuration group.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <section aria-label="Configuration groups">
      {value ? (
        <div className="mb-3">
          <button
            type="button"
            className="btn btn-secondary w-100"
            onClick={() => onChange("", groups)}
          >
            <ActionIcon action="back" /> Back to groups
          </button>
        </div>
      ) : (
        <div className="card">
          <PageHeader
            title="Configuration Groups"
            icon="settings"
            onRefresh={() =>
              load().catch(() => setError("Could not load groups."))
            }
          >
            <button
              className="btn btn-primary"
              type="button"
              disabled={busy}
              onClick={() => {
                setError("");
                setEditing({ id: "", name: "" });
              }}
            >
              <ActionIcon action="add" />
              <span>Add group</span>
            </button>
          </PageHeader>
          <div className="card-body">
            <label htmlFor="group-search" className="form-label">
              Search groups
            </label>
            <input
              id="group-search"
              className="form-control mb-3"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
            <div style={{ display: "grid", gap: "1rem" }}>
              {filtered
                .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                .map((group) => (
                  <article key={group.id} className="card">
                    <div
                      className="card-body"
                      style={{ display: "grid", gap: ".75rem" }}
                    >
                      <h2
                        style={{
                          fontSize: "1.125rem",
                          margin: 0,
                          overflowWrap: "anywhere",
                        }}
                      >
                        {group.name}
                      </h2>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busy}
                        onClick={() => onChange(group.id, groups)}
                      >
                        <ActionIcon action="view" /> View entries
                      </button>
                      <ActionGroup>
                        <button
                          type="button"
                          className="btn btn-outline-primary"
                          disabled={busy}
                          onClick={() => {
                            setError("");
                            setEditing({ ...group });
                          }}
                        >
                          <ActionIcon action="edit" /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-danger"
                          disabled={busy}
                          onClick={() => {
                            setError("");
                            setRemoving(group);
                          }}
                        >
                          <ActionIcon action="delete" /> Delete
                        </button>
                      </ActionGroup>
                    </div>
                  </article>
                ))}
            </div>
            {filtered.length === 0 && <p>No records found</p>}
            <Pagination
              totalItems={filtered.length}
              currentPage={currentPage}
              pageSize={pageSize}
              pageSelected={setPage}
            />
          </div>
        </div>
      )}
      {error && !editing && !removing && (
        <div role="alert" className="alert alert-danger mt-2">
          {error}
        </div>
      )}
      <Modal
        show={!!editing}
        onHide={() => {
          if (!busy) {
            setEditing(null);
          }
        }}
      >
        <Modal.Header closeButton>
          <Modal.Title>
            {editing?.id ? "Rename group" : "Add group"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <form id="configuration-group-form" onSubmit={save}>
            <label htmlFor="group-name" className="form-label">
              Group name
            </label>
            <input
              id="group-name"
              className="form-control"
              maxLength={200}
              required
              value={editing?.name ?? ""}
              onChange={(event) =>
                setEditing(
                  (current) =>
                    current && { ...current, name: event.target.value },
                )
              }
              disabled={busy}
            />
            {error && (
              <div role="alert" className="text-danger mt-2">
                {error}
              </div>
            )}
          </form>
        </Modal.Body>
        <Modal.Footer>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => setEditing(null)}
          >
            <ActionIcon action="cancel" /> Cancel
          </button>
          <button
            type="submit"
            form="configuration-group-form"
            className="btn btn-primary"
            disabled={busy}
          >
            <ActionIcon action="save" /> Save
          </button>
        </Modal.Footer>
      </Modal>
      <Modal
        show={!!removing}
        onHide={() => {
          if (!busy) {
            setRemoving(null);
          }
        }}
      >
        <Modal.Header closeButton>
          <Modal.Title>Delete group</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          Delete {removing?.name}? Only empty groups can be deleted.
          {error && (
            <div role="alert" className="text-danger mt-2">
              {error}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => setRemoving(null)}
          >
            <ActionIcon action="cancel" /> Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy}
            onClick={() => void remove()}
          >
            <ActionIcon action="delete" /> Confirm
          </button>
        </Modal.Footer>
      </Modal>
    </section>
  );
}
