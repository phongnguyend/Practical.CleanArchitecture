import type { StoredFile, AuditLog } from "../../../store/models";
import AuditAction from "../../../components/AuditAction/AuditAction";
import { useState, useEffect } from "react";
import { NavLink } from "react-router-dom";
import { Button } from "react-bootstrap";
import Modal from "../../../components/Modal/Modal";
import axios from "../axios";
import ActionIcon from "../../../components/ActionIcon/ActionIcon";

type FileType = {
  id: string;
  name: string;
  fileName: string;
};

const ListFiles = () => {
  const [pageTitle] = useState("Files");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingFile, setDeletingFile] = useState<FileType>({
    id: "",
    name: "",
    fileName: "",
  });
  const [showAuditLogsModal, setShowAuditLogsModal] = useState(false);
  const [files, setFiles] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [errorMessage] = useState("");

  const fetchFiles = async () => {
    try {
      const response = await axios.get("");
      setFiles(response.data);
    } catch (error) {
      console.log(error);
    }
  };

  const downloadFile = async (file: FileType) => {
    try {
      const response = await axios.get(file.id + "/download", {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(response.data);
      const element = document.createElement("a");
      element.href = url;
      element.download = file.fileName;
      document.body.appendChild(element);
      element.click();
    } catch (error) {
      console.log(error);
    }
  };

  const viewAuditLogs = async (file: FileType) => {
    try {
      const response = await axios.get(file.id + "/auditLogs");
      setAuditLogs(response.data);
      setShowAuditLogsModal(true);
    } catch {
      //
    }
  };

  const deleteFile = (file: FileType) => {
    setShowDeleteModal(true);
    setDeletingFile(file);
  };

  const deleteCanceled = () => {
    setShowDeleteModal(false);
    setDeletingFile({ id: "", name: "", fileName: "" });
  };

  const deleteConfirmed = async () => {
    const file = deletingFile;
    try {
      await axios.delete(file.id, file);
      await fetchFiles();
      setShowDeleteModal(false);
      setDeletingFile({ id: "", name: "", fileName: "" });
    } catch (error) {
      console.log(error);
    }
  };

  const formatDateTime = (value: string) => {
    if (!value) {
      return value;
    }
    const date = new Date(value);
    return date.toLocaleDateString() + " " + date.toLocaleTimeString();
  };

  useEffect(() => {
    const controller = new AbortController();
    void axios
      .get("", { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) {
          setFiles(response.data);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.log(error);
        }
      });
    return () => {
      controller.abort();
    };
  }, []);

  const rows = files?.map((file: StoredFile) => (
    <tr key={file.id}>
      <td>
        <NavLink to={"/files/" + file.id}>
          <ActionIcon action="view" />
          {file.name + " (" + file.fileName + ")"}
        </NavLink>
      </td>
      <td>{file.description}</td>
      <td>{file.size}</td>
      <td>{formatDateTime(file.uploadedTime)}</td>
      <td>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => downloadFile(file)}
        >
          <ActionIcon action="download" /> Download
        </button>
        &nbsp;
        <NavLink className="btn btn-primary" to={"/files/edit/" + file.id}>
          <ActionIcon action="edit" /> Edit
        </NavLink>
        &nbsp;
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => viewAuditLogs(file)}
        >
          <ActionIcon action="history" /> View Audit Logs
        </button>
        &nbsp;
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => deleteFile(file)}
        >
          <ActionIcon action="delete" /> Delete
        </button>
      </td>
    </tr>
  ));

  const table = files ? (
    <table className="table">
      <thead>
        <tr>
          <th>Name</th>
          <th>Description</th>
          <th>Size</th>
          <th>Uploaded Time</th>
          <th></th>
        </tr>
      </thead>
      <tbody>{rows}</tbody>
    </table>
  ) : null;

  const auditLogsRows = auditLogs?.map((auditLog: AuditLog) => (
    <tr key={auditLog.id}>
      <td>{formatDateTime(auditLog.createdDateTime)}</td>
      <td>{auditLog.userName}</td>
      <td>
        <AuditAction action={auditLog.action} />
      </td>
      <td style={{ color: auditLog.highLight.name ? "red" : "" }}>
        {auditLog.data.name}
      </td>
      <td style={{ color: auditLog.highLight.description ? "red" : "" }}>
        {auditLog.data.description}
      </td>
      <td style={{ color: auditLog.highLight.fileName ? "red" : "" }}>
        {auditLog.data.fileName}
      </td>
      <td style={{ color: auditLog.highLight.fileLocation ? "red" : "" }}>
        {auditLog.data.fileLocation}
      </td>
    </tr>
  ));

  const auditLogsModal = (
    <Modal
      size="xl"
      show={showAuditLogsModal}
      onHide={() => setShowAuditLogsModal(false)}
    >
      <Modal.Header closeButton>
        <Modal.Title>
          <ActionIcon action="audit" />
          Audit Logs
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Date Time</th>
                <th>User Name</th>
                <th>Action</th>
                <th>Name</th>
                <th>Description</th>
                <th>File Name</th>
                <th>File Location</th>
              </tr>
            </thead>
            <tbody>{auditLogsRows}</tbody>
          </table>
        </div>
      </Modal.Body>
    </Modal>
  );

  const deleteModal = (
    <Modal show={showDeleteModal} onHide={deleteCanceled}>
      <Modal.Header closeButton>
        <Modal.Title>
          <ActionIcon action="delete" />
          Delete File
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        Are you sure you want to delete
        <strong> {deletingFile?.name}</strong>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={deleteCanceled}>
          <ActionIcon action="cancel" /> No
        </Button>
        <Button variant="primary" onClick={deleteConfirmed}>
          <ActionIcon action="confirm" /> Yes
        </Button>
      </Modal.Footer>
    </Modal>
  );

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <ActionIcon action="files" />
          {pageTitle}
          <NavLink
            className="btn btn-primary"
            style={{ float: "right" }}
            to="/files/upload"
          >
            <ActionIcon action="upload" /> Upload File
          </NavLink>
        </div>
        <div className="card-body">
          <div className="table-responsive">{table}</div>
        </div>
      </div>
      {errorMessage ? (
        <div className="alert alert-danger">Error: {errorMessage}</div>
      ) : null}
      {deleteModal}
      {auditLogsModal}
    </div>
  );
};

export default ListFiles;
