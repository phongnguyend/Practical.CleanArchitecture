"use client";

import AuditAction from "../../../components/AuditAction/AuditAction";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "react-bootstrap";
import Modal from "../../../components/Modal/Modal";

import Star from "../../../components/Star/Star";
import axios from "../axios";
import ActionIcon from "../../../components/ActionIcon/ActionIcon";
import FilePicker from "../../../components/FilePicker/FilePicker";

interface Product {
  id: string;
  name: string;
  code: string;
  imageUrl: string;
  price: number;
  starRating: number;
  description: string;
}

interface AuditLog {
  id: string;
  action: string;
  objectId: string;
  log: string;
  createdDateTime: string;
  createdBy: string;
  userName: string;
  highLight: {
    code: boolean;
    name: boolean;
    description: boolean;
  };
  data: {
    code: string;
    imageUrl: string;
    price: number;
    starRating: number;
    name: string;
    description: string;
  };
}

const ListProducts = () => {
  const [pageTitle, setPageTitle] = useState<string>("Product List");
  const [products, setProducts] = useState<Product[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [showImage, setShowImage] = useState<boolean>(false);
  const [listFilter, setListFilter] = useState<string>("");
  const [auditLogsModalOpen, setAuditLogsModalOpen] = useState<boolean>(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [importCsvModalOpen, setImportCsvModalOpen] = useState<boolean>(false);
  const [importingFile, setImportingFile] = useState<File | null>(null);
  const [importCsvFormSubmitted, setImportCsvFormSubmitted] =
    useState<boolean>(false);

  const toggleImage = () => {
    setShowImage(!showImage);
  };

  const filterChanged = (event: React.ChangeEvent<HTMLInputElement>) => {
    setListFilter(event.target.value);
  };

  const performFilter = (filterBy: string) => {
    filterBy = filterBy.toLocaleLowerCase();
    return products.filter(
      (product: Product) =>
        product.name.toLocaleLowerCase().indexOf(filterBy) !== -1,
    );
  };

  const onRatingClicked = (event: string) => {
    const newPageTitle = "Product List: " + event;
    setPageTitle(newPageTitle);
  };

  const viewAuditLogs = async (product: Product) => {
    try {
      const response = await axios.get(product.id + "/auditLogs");
      const fetchedAuditLogs = response.data;
      setAuditLogs(fetchedAuditLogs);
    } catch (error) {
      console.log(error);
    }
    setAuditLogsModalOpen(true);
  };

  const exportAsPdf = async () => {
    const rs = await axios.get("/ExportAsPdf", { responseType: "blob" });
    const url = window.URL.createObjectURL(rs.data);
    const element = document.createElement("a");
    element.href = url;
    element.download = "Products.pdf";
    document.body.appendChild(element);
    element.click();
  };

  const exportAsCsv = async () => {
    const rs = await axios.get("/ExportAsCsv", { responseType: "blob" });
    const url = window.URL.createObjectURL(rs.data);
    const element = document.createElement("a");
    element.href = url;
    element.download = "Products.csv";
    document.body.appendChild(element);
    element.click();
  };

  const deleteProduct = (product: Product) => {
    setDeleteModalOpen(true);
    setDeletingProduct(product);
  };

  const deleteCanceled = () => {
    setDeleteModalOpen(false);
    setDeletingProduct(null);
  };

  const deleteConfirmed = async () => {
    const product = deletingProduct;
    if (product) {
      try {
        await axios.delete(product.id);
        fetchProducts();
      } catch (error) {
        console.log(error);
      }
    }
    setDeleteModalOpen(false);
    setDeletingProduct(null);
  };

  const formatDateTime = (value: string | null | undefined) => {
    if (!value) {
      return value;
    }
    const date = new Date(value);
    return date.toLocaleDateString() + " " + date.toLocaleTimeString();
  };

  const openImportCsvModal = () => {
    setImportCsvModalOpen(true);
    setImportingFile(null);
    setImportCsvFormSubmitted(false);
  };

  const importCsvCanceled = () => {
    setImportCsvModalOpen(false);
    setImportingFile(null);
    setImportCsvFormSubmitted(false);
  };

  const fileChanged = (event: React.ChangeEvent<HTMLInputElement>) => {
    setImportingFile(event.target.files?.item(0) || null);
  };

  const importCsvConfirmed = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setImportCsvFormSubmitted(true);
    if (!importingFile) {
      return;
    }
    const formData = new FormData();
    formData.append("formFile", importingFile);
    await axios.post("ImportCsv", formData);
    setImportCsvModalOpen(false);
    setImportingFile(null);
    setImportCsvFormSubmitted(false);

    fetchProducts();
  };

  const fetchProducts = async () => {
    try {
      const response = await axios.get("");
      const fetchedProducts = response.data;
      setProducts(fetchedProducts);
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const filteredProducts = listFilter ? performFilter(listFilter) : products;

  const rows = filteredProducts?.map((product: Product) => (
    <tr key={product.id}>
      <td>
        {showImage ? (
          <Image
            src={product.imageUrl || "next.svg"}
            alt=""
            className="img-responsive center-block"
            width={50}
            height={50}
            title={product.name}
            style={{ width: "50px", margin: "2px" }}
          />
        ) : null}
      </td>
      <td>
        <Link href={"/products/" + product.id}>
          <ActionIcon action="view" />
          {product.name}
        </Link>
      </td>
      <td>{product.code?.toLocaleUpperCase()}</td>
      <td>{product.description}</td>
      <td>{product.price || (5).toFixed(2)}</td>
      <td>
        <Star
          rating={product.starRating || 4}
          ratingClicked={(event) => onRatingClicked(event)}
        ></Star>
      </td>
      <td>
        <Link className="btn btn-primary" href={"/products/edit/" + product.id}>
          <ActionIcon action="edit" /> Edit
        </Link>
        &nbsp;
        <button
          type="button"
          className="btn btn-primary btn-secondary"
          onClick={() => viewAuditLogs(product)}
        >
          <ActionIcon action="history" /> View Audit Logs
        </button>
        &nbsp;
        <button
          type="button"
          className="btn btn-primary btn-danger"
          onClick={() => deleteProduct(product)}
        >
          <ActionIcon action="delete" /> Delete
        </button>
      </td>
    </tr>
  ));

  const table = products ? (
    <table className="table">
      <thead>
        <tr>
          <th>
            <button className="btn btn-primary" onClick={toggleImage}>
              <ActionIcon action={showImage ? "hide" : "show"} />{" "}
              {showImage ? "Hide" : "Show"} Image
            </button>
          </th>
          <th>Product</th>
          <th>Code</th>
          <th>Description</th>
          <th>Price</th>
          <th>5 Star Rating</th>
          <th></th>
        </tr>
      </thead>
      <tbody>{rows}</tbody>
    </table>
  ) : null;
  const auditLogRows = auditLogs?.map((auditLog: AuditLog) => (
    <tr key={auditLog.id}>
      <td>{formatDateTime(auditLog.createdDateTime)}</td>
      <td>{auditLog.userName}</td>
      <td>
        <AuditAction action={auditLog.action} />
      </td>
      <td style={{ color: auditLog.highLight.code ? "red" : "" }}>
        {auditLog.data.code}
      </td>
      <td style={{ color: auditLog.highLight.name ? "red" : "" }}>
        {auditLog.data.name}
      </td>
      <td style={{ color: auditLog.highLight.description ? "red" : "" }}>
        {auditLog.data.description}
      </td>
    </tr>
  ));
  const auditLogsModal = (
    <Modal
      size="xl"
      show={auditLogsModalOpen}
      onHide={() => setAuditLogsModalOpen(false)}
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
                <th>Code</th>
                <th>Name</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>{auditLogRows}</tbody>
          </table>
        </div>
      </Modal.Body>
    </Modal>
  );

  const deleteModal = (
    <Modal show={deleteModalOpen} onHide={deleteCanceled}>
      <Modal.Header closeButton>
        <Modal.Title>
          <ActionIcon action="delete" />
          Delete Product
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        Are you sure you want to delete
        <strong> {deletingProduct?.name}</strong>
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

  const importCsvModal = (
    <Modal show={importCsvModalOpen} onHide={importCsvCanceled}>
      <Modal.Header closeButton>
        <Modal.Title>
          <ActionIcon action="import" />
          Import Csv
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <form id="listproducts-modal-form-1" onSubmit={importCsvConfirmed}>
          <div className="mb-3 row">
            <div className="col-sm-12">
              <FilePicker
                id="importingFile"
                name="importingFile"
                label="CSV file"
                hint="CSV files (.csv)"
                file={importingFile}
                invalid={importCsvFormSubmitted && !importingFile}
                onChange={fileChanged}
                accept=".csv,text/csv"
              />
            </div>
          </div>
        </form>
      </Modal.Body>
      <Modal.Footer>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={importCsvCanceled}
        >
          Cancel
        </button>
        <button
          type="submit"
          form="listproducts-modal-form-1"
          className="btn btn-primary"
        >
          <ActionIcon action="import" /> Import
        </button>
      </Modal.Footer>
    </Modal>
  );

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <ActionIcon action="products" />
          {pageTitle}
          <div style={{ float: "right" }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={exportAsPdf}
            >
              <ActionIcon action="export" /> Export as Pdf
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={exportAsCsv}
            >
              <ActionIcon action="export" /> Export as Csv
            </button>

            <button
              className="btn btn-primary"
              onClick={() => openImportCsvModal()}
            >
              <ActionIcon action="import" /> Import Csv
            </button>
            <Link className="btn btn-primary" href="/products/add">
              <ActionIcon action="add" /> Add Product
            </Link>
          </div>
        </div>
        <div className="card-body">
          <div className="row">
            <div className="col-md-2">Filter by:</div>
            <div className="col-md-4">
              <input
                type="text"
                aria-label="Filter records"
                value={listFilter}
                onChange={(event) => filterChanged(event)}
              />
            </div>
          </div>
          {listFilter ? (
            <div className="row">
              <div className="col-md-6">
                <h4>Filtered by: {listFilter}</h4>
              </div>
            </div>
          ) : null}
          <div className="table-responsive">{table}</div>
        </div>
      </div>
      {deleteModal}
      {auditLogsModal}
      {importCsvModal}
    </div>
  );
};

export default ListProducts;
