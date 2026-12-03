import { useEffect, useState } from "react";
import axios from "./axios";
import { isAxiosError } from "axios";
import Modal from "../../components/Modal/Modal";
import ActionIcon from "../../components/ActionIcon/ActionIcon";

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
    const controller = new AbortController();
    void axios
      .get<ConfigurationGroup[]>("", { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setGroups(data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError("Could not load configuration groups.");
        }
      });
    return () => {
      controller.abort();
    };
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
      if (editing.id) {
        await axios.put(editing.id, { name: editing.name.trim() });
      } else {
        await axios.post("", { name: editing.name.trim() });
      }
      await load();
      setEditing(null);
    } catch (failure) {
      setError(
        (isAxiosError<{ message?: string }>(failure)
          ? failure.response?.data?.message
          : undefined) ?? "Could not save configuration group.",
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
    } catch (failure) {
      setError(
        (isAxiosError<{ message?: string }>(failure)
          ? failure.response?.data?.message
          : undefined) ?? "Could not delete configuration group.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <section aria-label="Configuration groups">
      {value ? (
        <div className="d-flex flex-wrap gap-3 align-items-center mb-3">
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => onChange("", groups)}
          >
            <ActionIcon action="back" /> Back to groups
          </button>
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <span>
              <ActionIcon action="settings" />
              Configuration groups
            </span>
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={busy}
                onClick={() =>
                  void load().catch(() => setError("Could not load groups."))
                }
              >
                <ActionIcon action="refresh" /> Refresh
              </button>
              <button
                className="btn btn-primary"
                type="button"
                disabled={busy}
                onClick={() => {
                  setError("");
                  setEditing({ id: "", name: "" });
                }}
              >
                <ActionIcon action="add" /> Add group
              </button>
            </div>
          </div>
          <div className="card-body">
            <label htmlFor="group-search" className="form-label">
              Search groups
            </label>
            <input
              id="group-search"
              className="form-control mb-3"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {groups
                    .filter((group) =>
                      group.name.toLowerCase().includes(search.toLowerCase()),
                    )
                    .map((group) => (
                      <tr key={group.id}>
                        <td>{group.name}</td>
                        <td>
                          <div
                            style={{
                              display: "inline-flex",
                              flexWrap: "nowrap",
                              gap: ".5rem",
                            }}
                          >
                            <button
                              type="button"
                              className="btn btn-outline-primary"
                              onClick={() => onChange(group.id, groups)}
                            >
                              <ActionIcon action="view" /> View entries
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => {
                                setError("");
                                setEditing({ ...group });
                              }}
                            >
                              <ActionIcon action="edit" /> Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger"
                              onClick={() => {
                                setError("");
                                setRemoving(group);
                              }}
                            >
                              <ActionIcon action="delete" /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {!groups.length && (
                <p>No configuration groups. Add a group to get started.</p>
              )}
            </div>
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
            <ActionIcon action="save" /> Save group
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
            <ActionIcon action="delete" /> Delete group
          </button>
        </Modal.Footer>
      </Modal>
    </section>
  );
}
