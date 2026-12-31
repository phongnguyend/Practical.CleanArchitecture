import AuditEntries from "../../components/AuditEntries/AuditEntries";
import PageHeader from "../../components/PageHeader/PageHeader";
import { useState, useEffect } from "react";
import Pagination from "../../components/Pagination/Pagination";
import axios from "./axios";

import "./AuditLogs.css";

const AuditLogs = () => {
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [pageTitle] = useState("Audit logs");
  const [currentPage, setCurrentPage] = useState(1);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const pageSize = 5;

  useEffect(() => {
    fetchAuditLogs(currentPage, pageSize);
  }, []);

  const fetchAuditLogs = async (currentPage: number, pageSize: number) => {
    setBusy(true);
    try {
      setError("");
      const response = await axios.get(
        "paged?page=" + currentPage + "&pageSize=" + pageSize,
      );
      const data = response.data;
      setAuditLogs(data.items);
      setTotalItems(data.totalItems);
    } catch (error) {
      setError("Request failed. Please refresh the audit logs.");
    } finally {
      setBusy(false);
    }
  };

  const pageSelected = async (page: number) => {
    setCurrentPage(page);
    await fetchAuditLogs(page, pageSize);
  };

  const pagination = (
    <div>
      <Pagination
        pageSelected={pageSelected}
        disabled={busy}
        totalItems={totalItems}
        pageSize={pageSize}
        currentPage={currentPage}
      />
    </div>
  );

  return (
    <div className="card mobile-screen">
      <PageHeader
        title={pageTitle}
        busy={busy}
        onRefresh={() => fetchAuditLogs(currentPage, pageSize)}
      ></PageHeader>
      <div className="card-body">
        <input className="form-control mb-3" aria-label="Search records" placeholder="Search records" value={search} onChange={event => setSearch(event.target.value)} />
        {(auditLogs.length > 0 || (!busy && !error)) && (
          <AuditEntries entries={auditLogs.filter(entry => JSON.stringify(entry).toLowerCase().includes(search.toLowerCase()))} />
        )}
        {pagination}
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
};

export default AuditLogs;
