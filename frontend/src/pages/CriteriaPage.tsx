import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PlusCircle, Save, Trash2 } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { ErrorState } from "../components/ErrorState";
import { LoadingState } from "../components/LoadingState";
import { LicenseTypeBadge } from "../components/StatusBadge";
import { api } from "../lib/api";
import { licenseTypes } from "../lib/licenseTypes";
import type { EvaluationCriterion, LicenseType } from "../lib/types";

export function CriteriaPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [licenseType, setLicenseType] = useState<LicenseType>("B");
  const [draft, setDraft] = useState({ name: "", description: "" });
  const criteriaQuery = useQuery({
    queryKey: ["criteria", licenseType, true],
    queryFn: () => api.getCriteria({ licenseType, includeInactive: true }),
    enabled: user?.role === "SCHOOL_ADMIN"
  });
  const createMutation = useMutation({
    mutationFn: api.createCriterion,
    onSuccess: async () => {
      setDraft({ name: "", description: "" });
      await queryClient.invalidateQueries({ queryKey: ["criteria"] });
    }
  });
  const updateMutation = useMutation({
    mutationFn: ({ criterion, input }: { criterion: EvaluationCriterion; input: Partial<EvaluationCriterion> }) =>
      api.updateCriterion(criterion.id, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["criteria"] });
    }
  });
  const deleteMutation = useMutation({
    mutationFn: api.deleteCriterion,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["criteria"] });
    }
  });

  if (user?.role !== "SCHOOL_ADMIN") {
    return <ErrorState message="Only school administrators can manage evaluation criteria." />;
  }

  if (criteriaQuery.isLoading) {
    return <LoadingState label="Loading criteria" />;
  }

  if (criteriaQuery.isError) {
    return <ErrorState message="Criteria could not be loaded." />;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createMutation.mutate({
      licenseType,
      name: draft.name,
      description: draft.description.trim() || null
    });
  }

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Evaluation criteria</h2>
            <p className="mt-1 text-sm text-slate-500">Configure criteria by license type.</p>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">License</span>
            <select
              value={licenseType}
              onChange={(event) => setLicenseType(event.target.value as LicenseType)}
              className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              {licenseTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-3 border-b border-slate-200 p-5 md:grid-cols-[1fr_1fr_auto]">
          <input
            required
            value={draft.name}
            onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
            placeholder="Criterion name"
            className="h-10 rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          <input
            value={draft.description}
            onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
            placeholder="Description"
            className="h-10 rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            Add
          </button>
        </form>

        {createMutation.isError || updateMutation.isError || deleteMutation.isError ? (
          <div className="border-b border-slate-200 px-5 py-4">
            <ErrorState message={(createMutation.error ?? updateMutation.error ?? deleteMutation.error)?.message ?? "Criteria update failed."} />
          </div>
        ) : null}

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Order</th>
                <th className="px-5 py-3">License</th>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Description</th>
                <th className="px-5 py-3">Active</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(criteriaQuery.data ?? []).map((criterion) => (
                <tr key={criterion.id}>
                  <td className="px-5 py-4">
                    <input
                      type="number"
                      value={criterion.displayOrder}
                      onChange={(event) => updateMutation.mutate({ criterion, input: { displayOrder: Number(event.target.value) } })}
                      className="h-9 w-20 rounded-md border border-slate-300 px-2 text-sm"
                    />
                  </td>
                  <td className="px-5 py-4">
                    <LicenseTypeBadge licenseType={criterion.licenseType} />
                  </td>
                  <td className="px-5 py-4">
                    <input
                      value={criterion.name}
                      onChange={(event) => updateMutation.mutate({ criterion, input: { name: event.target.value } })}
                      className="h-9 rounded-md border border-slate-300 px-2 text-sm"
                    />
                  </td>
                  <td className="px-5 py-4 text-slate-700">{criterion.description ?? ""}</td>
                  <td className="px-5 py-4">
                    <input
                      type="checkbox"
                      checked={criterion.active}
                      onChange={(event) => updateMutation.mutate({ criterion, input: { active: event.target.checked } })}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => updateMutation.mutate({ criterion, input: { active: criterion.active } })}
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Save className="h-4 w-4" aria-hidden="true" />
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(criterion.id)}
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Disable
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
