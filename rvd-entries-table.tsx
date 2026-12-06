import { Pencil, Check, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  certificateDates,
  dateLabel,
  money,
  quantityLabel,
  type Employee,
  type Entry,
} from "@/lib/rvd";
export function EntriesTable({
  entries,
  employees,
  onEdit,
  onReview,
  manager,
}: {
  entries: Entry[];
  employees: Employee[];
  onEdit: (e: Entry) => void;
  onReview: (e: Entry, r: "Conferido" | "Corrigir") => void;
  manager: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>
            <th>Data</th>
            <th>Colaborador / referência</th>
            <th>Ocorrência</th>
            <th>Dias / valor / detalhes</th>
            <th>Conferência</th>
            <th className="no-print">Ações</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => {
            const person = employees.find((p) => p.id === e.employee_id);
            const certificate = e.category === "Atestado" ? certificateDates(e.date, e.days) : null;
            return (
              <tr key={e.id}>
                <td className="whitespace-nowrap">{dateLabel(e.date)}</td>
                <td>
                  <div className="font-medium whitespace-nowrap">
                    {person?.name || "Abastecimento de gás"}
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-1">
                    {person?.sector || e.notes}
                  </div>
                </td>
                <td className="whitespace-nowrap">{e.category}</td>
                <td>
                  {e.category === "Gás" ? (
                    <>
                      <div className="whitespace-nowrap">{money(e.amount)}</div>
                      <div className="text-[10px] text-muted-foreground mt-1">
                        {quantityLabel(e.quantity_kg)} kg
                      </div>
                    </>
                  ) : e.category === "Extra" ? (
                    money(e.amount)
                  ) : e.category === "Declaração" ? (
                    <>
                      <div>{quantityLabel(e.declaration_hours)} h</div>
                      <div className="text-[10px] text-muted-foreground mt-1">
                        {e.declaration_outcome || "Desfecho não informado"}
                      </div>
                    </>
                  ) : e.days ? (
                    <>
                      <div>
                        {e.days} dia{e.days > 1 ? "s" : ""}
                      </div>
                      {certificate && (
                        <div className="text-[10px] text-muted-foreground mt-1 whitespace-nowrap">
                          Término {dateLabel(certificate.end_date)} · retorno {dateLabel(certificate.return_date)}
                        </div>
                      )}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td>
                  <span
                    className={`soft-tag ${e.review === "Corrigir" ? "correct" : !e.review ? "pending" : ""}`}
                  >
                    {e.review || "A conferir"}
                  </span>
                </td>
                <td className="no-print">
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Editar lançamento"
                      aria-label={`Editar ${e.category}`}
                      onClick={() => onEdit(e)}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    {manager && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Conferir"
                          aria-label={`Conferir ${e.category}`}
                          onClick={() => onReview(e, "Conferido")}
                        >
                          <Check className="text-primary size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Pedir correção"
                          aria-label={`Corrigir ${e.category}`}
                          onClick={() => onReview(e, "Corrigir")}
                        >
                          <RotateCcw className="size-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
