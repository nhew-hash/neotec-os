/**
 * Onde a Neotec entrega em mãos: cidades a até 150 km de Araguari (linha reta,
 * calculada pelas coordenadas da sede de cada município). Nada de envio por
 * transportadora nem pagamento online: a equipe leva até o cliente (ou ele
 * retira na loja) e o pagamento é feito na hora, na mão.
 *
 * Para incluir/tirar uma cidade, edite a lista abaixo — o mapa do site e a
 * escolha de cidade no carrinho usam ela.
 */
export interface CidadeEntrega { nome: string; uf: "MG" | "GO"; km: number; lat: number; lng: number }

export const RAIO_ENTREGA_KM = 150;
export const ARAGUARI = { nome: "Araguari", uf: "MG" as const, lat: -18.6486, lng: -48.1872 };

export const CIDADES_ENTREGA: CidadeEntrega[] = [
  { nome: "Uberlândia", uf: "MG", km: 31, lat: -18.9186, lng: -48.2772 },
  { nome: "Cascalho Rico", uf: "MG", km: 34, lat: -18.5772, lng: -47.8717 },
  { nome: "Anhanguera", uf: "GO", km: 35, lat: -18.3339, lng: -48.2203 },
  { nome: "Cumari", uf: "GO", km: 43, lat: -18.2647, lng: -48.1511 },
  { nome: "Grupiara", uf: "MG", km: 51, lat: -18.5003, lng: -47.7311 },
  { nome: "Indianópolis", uf: "MG", km: 52, lat: -19.0386, lng: -47.9175 },
  { nome: "Estrela do Sul", uf: "MG", km: 53, lat: -18.7458, lng: -47.6936 },
  { nome: "Três Ranchos", uf: "GO", km: 54, lat: -18.3539, lng: -47.7761 },
  { nome: "Tupaciguara", uf: "MG", km: 55, lat: -18.5919, lng: -48.705 },
  { nome: "Goiandira", uf: "GO", km: 58, lat: -18.1356, lng: -48.0872 },
  { nome: "Catalão", uf: "GO", km: 59, lat: -18.1656, lng: -47.9447 },
  { nome: "Ouvidor", uf: "GO", km: 60, lat: -18.2275, lng: -47.8353 },
  { nome: "Douradoquara", uf: "MG", km: 66, lat: -18.4339, lng: -47.5994 },
  { nome: "Nova Aurora", uf: "GO", km: 66, lat: -18.0597, lng: -48.2553 },
  { nome: "Corumbaíba", uf: "GO", km: 69, lat: -18.1417, lng: -48.5631 },
  { nome: "Romaria", uf: "MG", km: 69, lat: -18.8836, lng: -47.5806 },
  { nome: "Monte Carmelo", uf: "MG", km: 73, lat: -18.7247, lng: -47.4986 },
  { nome: "Monte Alegre de Minas", uf: "MG", km: 77, lat: -18.8706, lng: -48.881 },
  { nome: "Nova Ponte", uf: "MG", km: 77, lat: -19.1461, lng: -47.6778 },
  { nome: "Abadia dos Dourados", uf: "MG", km: 85, lat: -18.4914, lng: -47.3967 },
  { nome: "Iraí de Minas", uf: "MG", km: 85, lat: -18.9819, lng: -47.4614 },
  { nome: "Davinópolis", uf: "GO", km: 87, lat: -18.15, lng: -47.5569 },
  { nome: "Marzagão", uf: "GO", km: 88, lat: -17.9831, lng: -48.6414 },
  { nome: "Água Limpa", uf: "GO", km: 88, lat: -18.0772, lng: -48.7603 },
  { nome: "Pedrinópolis", uf: "MG", km: 100, lat: -19.2236, lng: -47.4578 },
  { nome: "Santa Juliana", uf: "MG", km: 101, lat: -19.3108, lng: -47.5322 },
  { nome: "Ipameri", uf: "GO", km: 103, lat: -17.7219, lng: -48.1597 },
  { nome: "Buriti Alegre", uf: "GO", km: 106, lat: -18.1381, lng: -49.0403 },
  { nome: "Coromandel", uf: "MG", km: 106, lat: -18.4734, lng: -47.2 },
  { nome: "Centralina", uf: "MG", km: 107, lat: -18.5836, lng: -49.1997 },
  { nome: "Prata", uf: "MG", km: 107, lat: -19.3086, lng: -48.9276 },
  { nome: "Araporã", uf: "MG", km: 108, lat: -18.4364, lng: -49.1858 },
  { nome: "Canápolis", uf: "MG", km: 108, lat: -18.7247, lng: -49.2047 },
  { nome: "Caldas Novas", uf: "GO", km: 111, lat: -17.7442, lng: -48.625 },
  { nome: "Itumbiara", uf: "GO", km: 111, lat: -18.4192, lng: -49.2153 },
  { nome: "Veríssimo", uf: "MG", km: 114, lat: -19.6672, lng: -48.3119 },
  { nome: "Rio Quente", uf: "GO", km: 115, lat: -17.7739, lng: -48.7725 },
  { nome: "Campo Alegre de Goiás", uf: "GO", km: 121, lat: -17.6364, lng: -47.7764 },
  { nome: "Perdizes", uf: "MG", km: 122, lat: -19.3517, lng: -47.2964 },
  { nome: "Uberaba", uf: "MG", km: 125, lat: -19.7472, lng: -47.9381 },
  { nome: "Campo Florido", uf: "MG", km: 130, lat: -19.7639, lng: -48.5719 },
  { nome: "Patrocínio", uf: "MG", km: 130, lat: -18.9439, lng: -46.9925 },
  { nome: "Urutaí", uf: "GO", km: 132, lat: -17.465, lng: -48.2017 },
  { nome: "Panamá", uf: "GO", km: 134, lat: -18.1781, lng: -49.355 },
  { nome: "Cachoeira Dourada", uf: "GO", km: 137, lat: -18.4858, lng: -49.4747 },
  { nome: "Ituiutaba", uf: "MG", km: 139, lat: -18.9747, lng: -49.465 },
  { nome: "Morrinhos", uf: "GO", km: 140, lat: -17.7311, lng: -49.1006 },
  { nome: "Conceição das Alagoas", uf: "MG", km: 142, lat: -19.9147, lng: -48.3839 },
  { nome: "Goiatuba", uf: "GO", km: 142, lat: -18.0125, lng: -49.3547 },
  { nome: "Capinópolis", uf: "MG", km: 146, lat: -18.6817, lng: -49.57 },
  { nome: "Guimarânia", uf: "MG", km: 149, lat: -18.8444, lng: -46.7903 },
];

/** Faixas de distância só pra organizar a lista na tela (prazo combinado no WhatsApp). */
export function faixaDistancia(km: number): "Até 50 km" | "50 a 100 km" | "100 a 150 km" {
  return km <= 50 ? "Até 50 km" : km <= 100 ? "50 a 100 km" : "100 a 150 km";
}

function normalizar(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/** Araguari (entrega na cidade) ou uma das cidades da lista. */
export function cidadeAtendida(nome: string): boolean {
  const n = normalizar(nome);
  return n === normalizar(ARAGUARI.nome) || CIDADES_ENTREGA.some((c) => normalizar(c.nome) === n);
}
