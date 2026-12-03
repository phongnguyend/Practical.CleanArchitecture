"use client";
import { useEffect } from "react";
import { mountToasts } from "./toast";
import "./toast.css";

export default function ToastContainer() {
  useEffect(() => mountToasts(), []);
  return null;
}
