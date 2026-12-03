"use client";

import AuditAction from "../../components/AuditAction/AuditAction";
import JsonViewer from "../../components/JsonViewer/JsonViewer";
import CopyToClipboard from "../../components/CopyToClipboard/CopyToClipboard";
import { useState, useEffect } from "react";
import Pagination from "../../components/Pagination/Pagination";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import axios from "./axios";

interface AuditLog {
  id: string;
  createdDateTime: string;
  userName: string;
  action: string;
  log: string;
}

const AuditLogs = () => {
  const [pageTitle] = useState("Audit Logs");
  const [currentPage, setCurrentPage] = useState(1);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const pageSize = 5;

  useEffect(() => {
    const controller = new AbortController();
    void axios
      .get("paged?page=" + currentPage + "&pageSize=" + pageSize, {
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setAuditLogs(data.items);
          setTotalItems(data.totalItems);
        }
      })
      .catch(() => {});
    return () => {
      controller.abort();
    };
  }, [currentPage]);

  const formatDateTime = (value: string) => {
    if (!value) {
      return value;
    }
    const date = new Date(value);
    return date.toLocaleDateString() + " " + date.toLocaleTimeString();
  };

  const pageSelected = async (page: number) => {
    setCurrentPage(page);
  };

  const rows = auditLogs?.map((auditLog) => (
    <tr key={auditLog.id}>
      <td>{formatDateTime(auditLog.createdDateTime)}</td>
      <td>{auditLog.userName}</td>
      <td>
        <AuditAction action={auditLog.action} />
      </td>
      <td>
        <div className="audit-data-actions">
          <div>
            <JsonViewer jsonData={auditLog.log} />
            <CopyToClipboard text={auditLog.log} />
          </div>
        </div>
        <div className="audit-data-preview">{auditLog.log}</div>
      </td>
    </tr>
  ));

  const table = auditLogs ? (
    <table className="table">
      <thead>
        <tr>
          <th>Date Time</th>
          <th>User Name</th>
          <th>Action</th>
          <th>Data</th>
        </tr>
      </thead>
      <tbody>{rows}</tbody>
    </table>
  ) : null;

  const pagination = (
    <div style={{ float: "right" }}>
      <Pagination
        pageSelected={pageSelected}
        totalItems={totalItems}
        pageSize={pageSize}
        currentPage={currentPage}
      />
    </div>
  );

  return (
    <div className="card">
      <div className="card-header">
        <ActionIcon action="audit" />
        {pageTitle}
      </div>
      <div className="card-body">
        {pagination}
        <div className="table-responsive" style={{ width: "100%" }}>
          {table}
        </div>
        {pagination}
      </div>
    </div>
  );
};

export default AuditLogs;
