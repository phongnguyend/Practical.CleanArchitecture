import { confirmModal } from "../../components/Modal/modalRuntime";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "react-bootstrap";
import Modal from "../../components/Modal/Modal";
import axios from "./axios";
import { RolePermissions } from "./RolePermissions";
import { RoleMembers } from "./Membership";
import ActionIcon from "../../components/ActionIcon/ActionIcon";

interface Role {
  id: string;
  name: string;
  normalizedName?: string;
}

export default function Roles({ mode }: { mode: "list" | "view" }) {
  const { id } = useParams();
  const [roles, setRoles] = useState<Role[]>([]);
  const [roleSearch, setRoleSearch] = useState("");
  const visibleRoles = roles.filter(item => item.name.toLowerCase().includes(roleSearch.trim().toLowerCase()));
  const [role, setRole] = useState<Role>({ id: "", name: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [editName, setEditName] = useState("");

  const load = useCallback(
    (signal?: AbortSignal) => {
      const request =
        mode === "list"
          ? axios.get<Role[]>("", { signal }).then(({ data }) => {
              if (!signal?.aborted) {
                setRoles(data);
              }
            })
          : axios.get<Role>(id!, { signal }).then(({ data }) => {
              if (!signal?.aborted) {
                setRole(data);
              }
            });
      return request
        .then(() => {
          if (!signal?.aborted) {
            setError("");
          }
        })
        .catch(() => {
          if (!signal?.aborted) {
            setError("Unable to load roles. Please try again.");
          }
        });
    },
    [id, mode],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => {
      controller.abort();
    };
  }, [load]);

  const saveEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingRole || !editName.trim()) {
      setError("Enter a role name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await axios.put<Role>(editingRole.id, {
        ...editingRole,
        name: editName.trim(),
      });
      setEditingRole(null);
      await load();
    } catch {
      setError("Unable to save the role. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (item: Role) => {
    setError("");
    setEditName(item.name);
    setEditingRole(item);
  };

  const remove = async (item: Role) => {
    if (
      !(await confirmModal(`Delete role ${item.name}?`, {
        title: "Delete Role",
        confirmText: "Delete",
      }))
    ) {
      return;
    }
    try {
      await axios.delete(item.id);
      await load();
    } catch {
      setError("Unable to delete the role. Please try again.");
    }
  };

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newName.trim()) {
      setError("Enter a role name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await axios.post<Role>("", { name: newName.trim() });
      setShowAddModal(false);
      setNewName("");
      await load();
    } catch {
      setError("Unable to add the role. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card mt-2">
      <div className="card-header">
        <ActionIcon action="roles" />
        {mode === "list" ? "Roles" : "Role Details"}
        {mode === "list" && (
          <button
            className="btn btn-primary float-end"
            type="button"
            onClick={() => {
              setError("");
              setNewName("");
              setShowAddModal(true);
            }}
          >
            <ActionIcon action="add" />
            Add Role
          </button>
        )}
      </div>
      <div className="card-body">
        {error && !showAddModal && !editingRole && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}
        {mode === "list" && (
          <div className="table-responsive">
            <div className="d-flex align-items-center gap-3 mb-3">
              <input type="search" className="form-control" style={{ maxWidth: "28rem" }}
                aria-label="Search roles" placeholder="Search roles by name" value={roleSearch}
                onChange={event => setRoleSearch(event.target.value)} />
              <span className="text-nowrap" role="status">{visibleRoles.length} of {roles.length}</span>
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {roleSearch && visibleRoles.length === 0 && (
                  <tr><td colSpan={2}>No matching roles.</td></tr>
                )}
                {visibleRoles.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link to={`/roles/${item.id}`}>
                        <ActionIcon action="view" />
                        {item.name}
                      </Link>
                    </td>
                    <td>
                      <button
                        className="btn btn-primary"
                        type="button"
                        onClick={() => openEdit(item)}
                      >
                        <ActionIcon action="edit" />
                        Edit
                      </button>{" "}
                      <button
                        className="btn btn-danger"
                        type="button"
                        onClick={() => void remove(item)}
                      >
                        <ActionIcon action="delete" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {mode === "view" && (
          <div className="d-flex flex-wrap align-items-center gap-3">
            <dl className="d-flex flex-wrap gap-4 mb-0 me-auto text-break">
              <div><dt>Name</dt><dd className="mb-0">{role.name}</dd></div>
              <div><dt>Normalized Name</dt><dd className="mb-0">{role.normalizedName}</dd></div>
            </dl>
            <button
              className="btn btn-primary"
              type="button"
              disabled={!role.id}
              onClick={() => openEdit(role)}
            >
              <ActionIcon action="edit" />
              Edit
            </button>
          </div>
        )}
        {mode === "view" && role.id && (
          <div key={role.id}>
            <RoleMembers roleId={role.id} />
            <RolePermissions roleId={role.id} />
          </div>
        )}
      </div>
      {mode !== "list" && (
        <div className="card-footer">
          <Link className="btn btn-outline-secondary" to="/roles">
            <ActionIcon action="back" />
            Back
          </Link>
        </div>
      )}
      <Modal show={showAddModal} onHide={() => setShowAddModal(false)}>
        <form onSubmit={add}>
          <Modal.Header closeButton>
            <Modal.Title>
              <ActionIcon action="add" />
              Add Role
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {error && (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            )}
            <label className="form-label" htmlFor="newRoleName">
              Name
            </label>
            <input
              className="form-control"
              id="newRoleName"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              required
              data-modal-autofocus=""
            />
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="secondary"
              type="button"
              onClick={() => setShowAddModal(false)}
            >
              <ActionIcon action="cancel" />
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={saving}>
              <ActionIcon action="save" />
              {saving ? "Saving..." : "Save"}
            </Button>
          </Modal.Footer>
        </form>
      </Modal>
      <Modal show={!!editingRole} onHide={() => setEditingRole(null)}>
        <form onSubmit={saveEdit}>
          <Modal.Header closeButton>
            <Modal.Title>
              <ActionIcon action="edit" />
              Edit Role
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {error && (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            )}
            <label className="form-label" htmlFor="editRoleName">
              Name
            </label>
            <input
              className="form-control"
              id="editRoleName"
              value={editName}
              onChange={(event) => setEditName(event.target.value)}
              required
              data-modal-autofocus=""
            />
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="secondary"
              type="button"
              onClick={() => setEditingRole(null)}
            >
              <ActionIcon action="cancel" />
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={saving}>
              <ActionIcon action="save" />
              {saving ? "Saving..." : "Save"}
            </Button>
          </Modal.Footer>
        </form>
      </Modal>
    </div>
  );
}
