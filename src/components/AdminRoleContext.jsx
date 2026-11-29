"use client";

import { createContext, useContext } from "react";

const AdminRoleContext = createContext("support"); // the safe default

export function AdminRoleProvider({ role, children }) {
    return <AdminRoleContext.Provider value={role}>{children}</AdminRoleContext.Provider>;
}

export const useAdminRole = () => useContext(AdminRoleContext);