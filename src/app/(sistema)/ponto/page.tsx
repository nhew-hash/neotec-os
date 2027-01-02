import { redirect } from "next/navigation";
import { Clock } from "lucide-react";
import { exigirCargo } from "@/lib/auth/exigir-cargo";
import { createAdminClient } from "@/lib/supabase/admin";
import { CARGOS_PONTO } from "@/services/equipe/cargos";
import { carregarJornada, turnoDoDia, type JornadaLinha, type RegistroPonto } from "@/services/equipe/ponto.service";
import { formatarHora, horarioPrevisto, itensDoDia, momentoBR, nomeMes, proximoTipo, resumirAtrasos, ROTULO_PONTO, tiposDoTurno, type EstadoChecklist, type ItemChecklist } from "@/services/equipe/jornada";
import { BotaoBaterPonto } from "@/components/ponto/botao-bater-ponto";

export const revalidate = 0;
export const dynamic = "force-dynamic";

function horaDe(iso: string): string {
  return formatarHora(momentoBR(new Date(iso)).minutos);
}

function Situacao({ r }: { r: RegistroPonto }) {
  if (r.situacao === "atraso") return <span className="text-xs font-medium text-red-600">{r.minutos} min de atraso</span>;
  if (r.situacao === "saiu_antes") return <span className="text-xs font-medium text-amber-600">{r.minutos} min antes</span>;
  if (r.situacao === "folga") return <span className="text-xs text-muted-foreground">fora da escala</span>;
  return <span className="text-xs text-emerald-600">no horário</span>;
}

export default async function PontoPage() {
  const auth = await exigirCargo(CARGOS_PONTO);
  if (!auth.permitido) redirect("/dashboard");

  const agora = new Date();
  const m = momentoBR(agora);
  const supabase = createAdminClient();
  const inicioMes = `${m.data.slice(0, 8)}01`;

  const jornada = await carregarJornada(supabase, auth.userId);
  const turno = turnoDoDia(jornada, agora);
  const { data: doMesBruto } = await supabase
    .from("ponto_registros")
    .select("*")
    .eq("usuario_id", auth.userId)
    .gte("data", inicioMes)
    .order("registrado_em", { ascending: false });
  const doMes = (doMesBruto ?? []) as RegistroPonto[];
  const hoje = doMes.filter((r) => r.data === m.data).reverse();
  const proximo = proximoTipo(turno, hoje.map((r) => r.tipo));
  const previstoProximo = proximo && turno ? horarioPrevisto(turno, proximo) : null;
  const mes = resumirAtrasos(m.data, doMes);

  const { data: checklistBruto } = await supabase.from("checklist_diario").select("itens, estado, enviado_em, respondido_em").eq("usuario_id", auth.userId).eq("data", m.data).maybeSingle();
  const checklist = checklistBruto as { itens: ItemChecklist[]; estado: EstadoChecklist; enviado_em: string | null; respondido_em: string | null } | null;

  // Admin: a equipe toda, hoje e no mês.
  const equipe: { nome: string; jornada: JornadaLinha; hoje: RegistroPonto[]; atrasos: number; minutos: number; checklist: string }[] = [];
  if (auth.cargo === "admin") {
    const { data: jornadas } = await supabase.from("equipe_jornada").select("*");
    for (const j of (jornadas ?? []) as JornadaLinha[]) {
      const [{ data: u }, { data: regs }, { data: ck }] = await Promise.all([
        supabase.from("usuarios").select("nome").eq("id", j.usuario_id).maybeSingle(),
        supabase.from("ponto_registros").select("*").eq("usuario_id", j.usuario_id).gte("data", inicioMes).order("registrado_em"),
        supabase.from("checklist_diario").select("itens, estado, enviado_em, respondido_em").eq("usuario_id", j.usuario_id).eq("data", m.data).maybeSingle(),
      ]);
      const lista = (regs ?? []) as RegistroPonto[];
      const r = resumirAtrasos(m.data, lista);
      const c = ck as { itens: ItemChecklist[]; estado: EstadoChecklist; enviado_em: string | null; respondido_em: string | null } | null;
      const feitos = c ? c.itens.filter((i) => !i.lembrete && c.estado[i.id] === true).length : 0;
      const total = c ? c.itens.filter((i) => !i.lembrete).length : 0;
      equipe.push({
        nome: (u as { nome?: string } | null)?.nome ?? "—",
        jornada: j,
        hoje: lista.filter((x) => x.data === m.data),
        atrasos: r.atrasos,
        minutos: r.minutosAtraso,
        checklist: !c?.enviado_em ? "não enviado" : !c.respondido_em ? "sem resposta" : `${feitos} de ${total} feitos`,
      });
    }
  }

  const itensHoje = checklist?.itens ?? (turno ? itensDoDia(m.diaSemana) : []);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div className="flex items-center gap-2">
        <Clock className="h-5 w-5 text-primary" />
        <div>
          <h1 className="font-display text-xl font-semibold text-foreground">Ponto</h1>
          <p className="text-sm text-muted-foreground">
            {turno
              ? `Hoje: ${formatarHora(turno.entrada)} às ${turno.saidaAlmoco != null ? `${formatarHora(turno.saidaAlmoco)} e ${formatarHora(turno.voltaAlmoco!)} às ` : ""}${formatarHora(turno.saida)}`
              : "Hoje não é dia de trabalho na sua escala."}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-black/[0.06] bg-white p-5 shadow-sm">
        {proximo ? (
          <BotaoBaterPonto rotulo={ROTULO_PONTO[proximo]} previsto={previstoProximo == null ? null : formatarHora(previstoProximo)} />
        ) : (
          <p className="text-center text-sm font-medium text-emerald-600">Todos os pontos de hoje batidos ✅</p>
        )}
        <ul className="mt-5 divide-y divide-black/[0.05]">
          {tiposDoTurno(turno).map((tipo) => {
            const r = hoje.find((x) => x.tipo === tipo);
            const prev = horarioPrevisto(turno, tipo);
            return (
              <li key={tipo} className="flex items-center justify-between py-2 text-sm">
                <span className="text-foreground">
                  {ROTULO_PONTO[tipo]}
                  {prev != null && <span className="ml-1 text-xs text-muted-foreground">({formatarHora(prev)})</span>}
                </span>
                {r ? (
                  <span className="flex items-center gap-2">
                    <span className="font-semibold">{horaDe(r.registrado_em)}</span>
                    <Situacao r={r} />
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">
          {mes.atrasos > 0 ? `Atrasos em ${nomeMes(m.data)}: ${mes.atrasos} (${mes.minutosAtraso} min no total).` : `Nenhum atraso em ${nomeMes(m.data)}.`}
        </p>
      </div>

      {itensHoje.length > 0 && (
        <div className="rounded-2xl border border-black/[0.06] bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-foreground">Checklist de hoje</h2>
          <p className="text-xs text-muted-foreground">
            {checklist?.enviado_em ? "Responda no WhatsApp o que já fez." : "Chega no seu WhatsApp às 10h30."}
          </p>
          <ul className="mt-3 flex flex-col gap-1.5 text-sm">
            {itensHoje.map((i) => {
              const feito = i.id === "ponto" ? hoje.some((r) => r.tipo === "entrada") : checklist?.estado?.[i.id] === true;
              return (
                <li key={i.id} className="flex gap-2">
                  <span>{i.lembrete ? "•" : feito ? "✅" : "⬜"}</span>
                  <span className={feito ? "text-muted-foreground line-through" : "text-foreground"}>{i.texto}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {auth.cargo === "admin" && equipe.length > 0 && (
        <div className="rounded-2xl border border-black/[0.06] bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-foreground">Equipe hoje</h2>
          <ul className="mt-3 divide-y divide-black/[0.05] text-sm">
            {equipe.map((e) => (
              <li key={e.jornada.usuario_id} className="flex flex-col gap-1 py-2">
                <span className="font-medium capitalize">{e.nome}</span>
                <span className="text-xs text-muted-foreground">
                  {e.hoje.length ? e.hoje.map((r) => `${ROTULO_PONTO[r.tipo]} ${horaDe(r.registrado_em)}`).join(" · ") : "Nenhum ponto hoje"}
                </span>
                <span className="text-xs text-muted-foreground">
                  Checklist: {e.checklist} · Atrasos em {nomeMes(m.data)}: {e.atrasos} ({e.minutos} min)
                </span>
                <span className="text-xs text-muted-foreground">
                  Avisos no WhatsApp: {e.jornada.avisos_ponto_whatsapp ? "ligados" : "desligados"} · Checklist automático: {e.jornada.checklist_ativo ? "ligado" : "desligado"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
