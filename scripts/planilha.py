#!/usr/bin/env python3
"""Cria (do zero) ou valida (por link) a planilha do Assistente de Medicações.

Esquema v3.0: a planilha é a fonte única da verdade, incluindo exames e
infusão, para que o caminho "colar o link" carregue todos os dados.

Uso:
  planilha.py criar --nome "Maria" [--titulo "..."] [--seed-teste]
  planilha.py validar --link "<url ou id da planilha>"

A validação é somente leitura. A criação escreve apenas na planilha nova.
"""
import argparse
import json
import re
import subprocess
import sys

CLI = "/opt/hatch/bin/hatch_gws_cli"
VERSAO = "v3.0"

ABAS = {
    "Medicações": ["Medicamento", "Dose", "Cp por dose", "Horários", "Frequência",
                   "Controlado", "Status", "Consumo cp/dia", "Total dia",
                   "Observação", "SUS", "Processo SUS (meses)", "Receita SUS",
                   "Processo SUS vence em"],
    "Movimentos": ["ID", "Data/hora", "Tipo", "Medicamento",
                   "Quantidade (cp)", "Autor", "Observação"],
    "Receitas": ["Medicamento", "Controlado", "Data emissão", "Validade (dias)",
                 "Vence em", "Status", "Foto (link Drive)", "Observação",
                 "Médico", "Segunda via", "Tipo"],
    "Exames": ["ID", "Médico solicitante", "Data solicitação",
               "Validade (dias)", "Vence em", "Tipo", "Exames pedidos",
               "Preparo", "Status", "Data realização", "Laboratório",
               "Requisição (link Drive)", "Resultado (link Drive)",
               "Observação"],
    "Infusões": ["Medicamento", "Dose", "Local", "Duração sessão (h)",
                 "Intervalo (semanas)", "Última infusão", "Próxima infusão",
                 "Observação"],
    "Estoque": ["Medicamento", "Saldo registrado (cp)", "Consumo cp/dia",
                "Dias restantes", "Etiqueta"],
    "Config": ["Chave", "Valor"],
    "Exportações": ["Data", "Versão", "Quem exportou",
                    "Resultado da conferência", "Observação"],
}


def run(*args, params=None, body=None):
    cmd = [CLI, "sheets", *args]
    if params is not None:
        cmd += ["--params", json.dumps(params)]
    if body is not None:
        cmd += ["--json", json.dumps(body)]
    out = subprocess.run(cmd, capture_output=True, text=True)
    if out.returncode != 0:
        raise SystemExit(f"Falha em {' '.join(args)}: {out.stderr.strip() or out.stdout.strip()}")
    return json.loads(out.stdout)


def extrair_id(link):
    m = re.search(r"/spreadsheets/d/([A-Za-z0-9_-]+)", link)
    if m:
        return m.group(1)
    if re.fullmatch(r"[A-Za-z0-9_-]{20,}", link.strip()):
        return link.strip()
    raise SystemExit("Não reconheci um link ou ID de planilha do Google nesse texto.")


def ler(sid, faixa):
    d = run("spreadsheets", "values", "get",
            params={"spreadsheetId": sid, "range": faixa})
    return d.get("values", [])


def escrever(sid, faixa, valores):
    run("spreadsheets", "values", "update",
        params={"spreadsheetId": sid, "range": faixa,
                "valueInputOption": "USER_ENTERED"},
        body={"values": valores})


def config_padrao(nome):
    return [
        ["Chave", "Valor"],
        ["versão do esquema", VERSAO],
        ["nome da pessoa", nome],
        ["fonte da verdade", "esta planilha"],
        ["confirmação manhã", "09:00"],
        ["e-mail sem confirmação manhã", "09:30"],
        ["confirmação tarde", "15:00"],
        ["e-mail sem confirmação tarde", "15:30"],
        ["noite", "só lembrete"],
        ["alertas estoque (dias)", "14, 3, 0"],
        ["alertas receita (dias antes)", "10, 5"],
        ["validade requisição de exame (dias)", "30"],
        ["baixa diária", "23:30"],
        ["dono das rotinas", "a definir na instalação"],
    ]


def criar(nome, titulo, seed):
    titulo = titulo or f"🌻 Medicações de {nome}"
    d = run("spreadsheets", "create", body={"properties": {"title": titulo}})
    sid = d["spreadsheetId"]
    # A planilha nasce com uma aba; renomeia para a primeira e adiciona o resto.
    primeira = d["sheets"][0]["properties"]
    reqs = [{"updateSheetProperties": {
        "properties": {"sheetId": primeira["sheetId"], "title": "Medicações"},
        "fields": "title"}}]
    for aba in list(ABAS)[1:]:
        reqs.append({"addSheet": {"properties": {"title": aba}}})
    run("spreadsheets", "batchUpdate", params={"spreadsheetId": sid},
        body={"requests": reqs})
    for aba, cabecalho in ABAS.items():
        escrever(sid, f"{aba}!A1", [cabecalho])
    escrever(sid, "Config!A1", config_padrao(nome))
    if seed:
        semear_teste(sid)
    print(json.dumps({
        "planilha": titulo,
        "id": sid,
        "link": f"https://docs.google.com/spreadsheets/d/{sid}/edit",
        "abas": list(ABAS),
        "seed_teste": seed,
    }, ensure_ascii=False, indent=2))
    return sid


def semear_teste(sid):
    """Dados fictícios para validar o fluxo do zero. Nunca usar em produção."""
    escrever(sid, "Medicações!A2", [
        ["Remédio Exemplo A", "10 mg", 1, "08:00", "diário", "não", "ativo",
         1, "10 mg", "fictício", "não", "", "", ""],
        ["Remédio Exemplo B", "5 mg", 1, "08:00 e 20:00", "diário", "sim",
         "ativo", 2, "10 mg", "fictício", "não", "", "", ""],
    ])
    escrever(sid, "Movimentos!A2", [
        ["abertura-exemplo-a", "01/01/2027 08:00", "abertura",
         "Remédio Exemplo A", 30, "instalação", "saldo inicial fictício"],
        ["abertura-exemplo-b", "01/01/2027 08:00", "abertura",
         "Remédio Exemplo B", 20, "instalação", "saldo inicial fictício"],
    ])
    escrever(sid, "Receitas!A2", [
        ["Remédio Exemplo B", "sim", "01/01/2027", 30, "31/01/2027",
         "vigente", "", "fictícia", "Dra. Exemplo", "não", "impressa"],
    ])
    escrever(sid, "Exames!A2", [
        ["exame-exemplo-1", "Dra. Exemplo", "01/01/2027", 30, "31/01/2027",
         "digital", "Hemograma (fictício)", "jejum de 8h", "pendente",
         "", "", "", "", ""],
    ])
    escrever(sid, "Infusões!A2", [
        ["Biológico Exemplo", "100 mg/frasco", "Centro de infusão exemplo",
         3, 6, "01/01/2027", "12/02/2027 07:30", "fictício"],
    ])
    # Estoque calculado por fórmula a partir de Medicações + Movimentos.
    linhas = []
    for i in (2, 3):
        linhas.append([
            f"=Medicações!A{i}",
            f"=SUMIF(Movimentos!D:D;A{i};Movimentos!E:E)",
            f"=Medicações!H{i}",
            f'=IF(C{i}>0;B{i}/C{i};"")',
            f'=IF(D{i}="";"a conferir";IF(D{i}<=14;"comprar";"ok"))',
        ])
    escrever(sid, "Estoque!A2", linhas)


def validar(link):
    sid = extrair_id(link)
    d = run("spreadsheets", "get", params={"spreadsheetId": sid})
    titulo = d.get("properties", {}).get("title", "")
    abas_presentes = [s["properties"]["title"] for s in d.get("sheets", [])]
    relatorio = {"planilha": titulo, "id": sid, "abas": {}, "problemas": []}
    for aba, esperado in ABAS.items():
        if aba not in abas_presentes:
            relatorio["abas"][aba] = "ausente"
            relatorio["problemas"].append(f"Aba ausente: {aba}")
            continue
        valores = ler(sid, f"{aba}!A1:Z2000")
        cabecalho = valores[0] if valores else []
        faltam = [c for c in esperado if c not in cabecalho]
        relatorio["abas"][aba] = {
            "linhas_de_dados": max(len(valores) - 1, 0),
            "colunas_faltando": faltam,
        }
        if faltam:
            relatorio["problemas"].append(
                f"{aba}: faltam colunas {', '.join(faltam)}")
    extras = [a for a in abas_presentes if a not in ABAS]
    if extras:
        relatorio["abas_extras"] = extras
    if "Config" in abas_presentes:
        cfg = {r[0]: r[1] for r in ler(sid, "Config!A1:B50") if len(r) >= 2}
        relatorio["versao_esquema"] = cfg.get("versão do esquema",
                                              cfg.get("versão", "não registrada"))
        relatorio["nome_na_config"] = cfg.get("nome da pessoa", "")
    relatorio["compativel_v3"] = not relatorio["problemas"]
    print(json.dumps(relatorio, ensure_ascii=False, indent=2))
    return relatorio


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("criar")
    c.add_argument("--nome", required=True)
    c.add_argument("--titulo")
    c.add_argument("--seed-teste", action="store_true")
    v = sub.add_parser("validar")
    v.add_argument("--link", required=True)
    a = p.parse_args()
    if a.cmd == "criar":
        criar(a.nome, a.titulo, a.seed_teste)
    else:
        validar(a.link)
