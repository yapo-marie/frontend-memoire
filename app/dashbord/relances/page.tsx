'use client';

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { LuMail, LuCalendar, LuBellRing } from "react-icons/lu";
import { authStorage, type AuthUser } from "../../../lib/auth-client";
import { useGestionStore, type Tenant } from "../GestionStore";
import { useState } from "react";

const formatDate = (value: string) => {
    if (!value) return "Date inconnue";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.valueOf())) return value;
    return parsed.toLocaleDateString("fr-FR");
};

const addMonths = (date: Date, months: number): Date => {
    const result = new Date(date);
    result.setMonth(result.getMonth() + months);
    return result;
};

const calculateNextDueDate = (entryDate: string, paymentMonths: number): Date | null => {
    if (!entryDate) return null;
    try {
        const entry = new Date(entryDate);
        if (Number.isNaN(entry.valueOf())) return null;

        const today = new Date();
        let nextDue = new Date(entry);

        // Find the next due date after today
        while (nextDue < today) {
            nextDue = addMonths(nextDue, paymentMonths);
        }

        return nextDue;
    } catch {
        return null;
    }
};

const getDaysUntilDue = (dueDate: Date | null): number => {
    if (!dueDate) return Infinity;
    const today = new Date();
    const diffTime = dueDate.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

export default function RelancesPage() {
    const tenants = useGestionStore((state) => state.tenants);
    const properties = useGestionStore((state) => state.properties);
    const loadTenants = useGestionStore((state) => state.loadTenants);
    const loadProperties = useGestionStore((state) => state.loadProperties);
    const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

    useEffect(() => {
        setCurrentUser(authStorage.getUser());
        loadTenants();
        loadProperties();
    }, [loadTenants, loadProperties]);

    const ownedTenants = useMemo(() => {
        if (!currentUser) return tenants;
        return tenants.filter((tenant) => tenant.ownerId === currentUser.id);
    }, [currentUser, tenants]);

    const propertyMap = useMemo(() => {
        return properties.reduce<Record<string, any>>((acc, prop) => {
            acc[prop.id] = prop;
            return acc;
        }, {});
    }, [properties]);

    const tenantsWithDueDates = useMemo(() => {
        return ownedTenants
            .map((tenant) => {
                const dueDate = calculateNextDueDate(tenant.entryDate, tenant.paymentMonths || 1);
                const daysUntil = getDaysUntilDue(dueDate);
                const property = tenant.propertyId ? propertyMap[tenant.propertyId] : null;

                return {
                    ...tenant,
                    dueDate,
                    daysUntil,
                    property,
                };
            })
            .filter((t) => t.dueDate !== null)
            .sort((a, b) => a.daysUntil - b.daysUntil);
    }, [ownedTenants, propertyMap]);

    const getUrgencyColor = (days: number) => {
        if (days < 0) return "bg-rose-100 text-rose-700 border-rose-200";
        if (days <= 7) return "bg-orange-100 text-orange-700 border-orange-200";
        if (days <= 14) return "bg-amber-100 text-amber-700 border-amber-200";
        return "bg-sky-100 text-sky-700 border-sky-200";
    };

    const getUrgencyLabel = (days: number) => {
        if (days < 0) return "En retard";
        if (days === 0) return "Aujourd'hui";
        if (days === 1) return "Demain";
        if (days <= 7) return `Dans ${days} jours`;
        if (days <= 14) return `Dans ${days} jours`;
        return `Dans ${days} jours`;
    };

    return (
        <div className="space-y-6">
            <div className="rounded-3xl border border-sky-100 bg-white/90 p-6 shadow">
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-xs uppercase tracking-[0.35em] text-slate-400">Relances de paiement</p>
                        <h1 className="text-2xl font-semibold text-slate-900">Échéances à venir</h1>
                        <p className="mt-2 text-sm text-slate-500">
                            Locataires triés par proximité de la date de paiement
                        </p>
                    </div>
                    <LuBellRing className="h-10 w-10 text-sky-500" />
                </div>
            </div>

            <div className="rounded-3xl border border-sky-100 bg-white/90 p-6 shadow">
                {tenantsWithDueDates.length === 0 ? (
                    <p className="text-center text-sm text-slate-500">Aucun locataire avec échéance à venir.</p>
                ) : (
                    <ul className="space-y-4">
                        {tenantsWithDueDates.map((tenant) => (
                            <li
                                key={tenant.id}
                                className={`rounded-2xl border p-4 transition hover:shadow-md ${getUrgencyColor(tenant.daysUntil)}`}
                            >
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-3">
                                            <h3 className="text-lg font-semibold text-slate-900">{tenant.name}</h3>
                                            <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold">
                                                {getUrgencyLabel(tenant.daysUntil)}
                                            </span>
                                        </div>
                                        <p className="mt-1 text-sm text-slate-600">
                                            {tenant.property ? tenant.property.name : "Non attribué"}
                                        </p>
                                        <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
                                            <div className="flex items-center gap-2">
                                                <LuCalendar className="h-4 w-4" />
                                                <span>Échéance: {tenant.dueDate ? formatDate(tenant.dueDate.toISOString()) : "N/A"}</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <LuMail className="h-4 w-4" />
                                                <span>{tenant.email}</span>
                                            </div>
                                        </div>
                                        {tenant.property && (
                                            <p className="mt-2 text-sm font-medium text-slate-700">
                                                Montant: {(tenant.property.rent * (tenant.paymentMonths || 1)).toLocaleString("fr-FR")} F CFA
                                            </p>
                                        )}
                                    </div>
                                    <Link
                                        href={`/dashbord/messages?recipient=${encodeURIComponent(tenant.email)}&subject=${encodeURIComponent("Rappel de paiement")}`}
                                        className="rounded-lg bg-white border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                                    >
                                        Envoyer rappel
                                    </Link>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}
