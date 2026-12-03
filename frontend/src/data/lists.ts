import type { MediaType } from "../types/tmdb";

export interface CuratedListItem {
  id: number;
  /** Título de reserva, caso a TMDB não retorne o item. */
  title: string;
  originalTitle?: string;
}

export interface CuratedList {
  slug: string;
  title: string;
  description: string;
  mediaType: MediaType;
  /** Em ordem de posição (1º primeiro). */
  items: CuratedListItem[];
}

const t = (id: number, title: string, originalTitle?: string): CuratedListItem => ({
  id,
  title,
  originalTitle: originalTitle && originalTitle !== title ? originalTitle : undefined,
});

export const CURATED_LISTS: CuratedList[] = [
  {
    slug: "mais-assistidos",
    title: "Filmes mais assistidos",
    description: "Os 100 filmes que todo mundo está vendo, do clássico ao lançamento. Quantos você já viu?",
    mediaType: "movie",
    items: [
      t(1560520, "Batman: A Queda do Morcego - Parte 1", "Batman: Knightfall Part 1: Knightfall"),
      t(980431, "Avatar Aang: O Último Mestre do Ar", "Avatar Aang: The Last Airbender"),
      t(1007757, "Como Mágica", "Swapped"),
      t(1311031, "Demon Slayer: Kimetsu no Yaiba Castelo Infinito", "Demon Slayer: Kimetsu no Yaiba Infinity Castle"),
      t(1632181, "Accidental Partners"),
      t(278, "Um Sonho de Liberdade", "The Shawshank Redemption"),
      t(1621552, "A Captura", "Facing El Chapo"),
      t(238, "O Poderoso Chefão", "The Godfather"),
      t(687163, "Devoradores de Estrelas", "Project Hail Mary"),
      t(389, "12 Homens e uma Sentença", "12 Angry Men"),
      t(240, "O Poderoso Chefão: Parte II", "The Godfather Part II"),
      t(424, "A Lista de Schindler", "Schindler's List"),
      t(1232449, "Corações Jovens", "Young Hearts"),
      t(936075, "Michael"),
      t(1218925, "Chainsaw Man – O Filme: Arco da Reze", "Chainsaw Man - The Movie: Reze Arc"),
      t(155, "Batman: O Cavaleiro das Trevas", "The Dark Knight"),
      t(129, "A Viagem de Chihiro", "Spirited Away"),
      t(1630423, "Meu Querido Assassino", "My Dearest Assassin"),
      t(122, "O Senhor dos Anéis: O Retorno do Rei", "The Lord of the Rings: The Return of the King"),
      t(497, "À Espera de um Milagre", "The Green Mile"),
      t(19404, "Dilwale vai levar a noiva", "Dilwale Dulhania Le Jayenge"),
      t(157336, "Interestelar", "Interstellar"),
      t(372058, "Your Name."),
      t(496243, "Parasita", "Parasite"),
      t(680, "Pulp Fiction: Tempo de Violência", "Pulp Fiction"),
      t(14537, "Harakiri"),
      t(429, "Três Homens em Conflito", "The Good, the Bad and the Ugly"),
      t(667257, "Cosas Imposibles", "Impossible Things"),
      t(13, "Forrest Gump: O Contador de Histórias", "Forrest Gump"),
      t(791523, "O Bosque Selvagem", "Wildwood"),
      t(120, "O Senhor dos Anéis: A Sociedade do Anel", "The Lord of the Rings: The Fellowship of the Ring"),
      t(769, "Os Bons Companheiros", "GoodFellas"),
      t(346, "Os Sete Samurais", "Seven Samurai"),
      t(12477, "Túmulo dos Vagalumes", "Grave of the Fireflies"),
      t(969681, "Homem-Aranha: Um Novo Dia", "Spider-Man: Brand New Day"),
      t(550, "Clube da Luta", "Fight Club"),
      t(121, "O Senhor dos Anéis: As Duas Torres", "The Lord of the Rings: The Two Towers"),
      t(637, "A Vida é Bela", "Life Is Beautiful"),
      t(11216, "Cinema Paradiso"),
      t(1765072, "Tudo Pode Ser Visto", "You Can See Everything"),
      t(598, "Cidade de Deus", "City of God"),
      t(1181678, "¿Quieres ser mi hijo?"),
      t(1022256, "Selena Gomez: Minha Mente e Eu", "Selena Gomez: My Mind & Me"),
      t(664280, "David Attenborough e Nosso Planeta", "David Attenborough: A Life on Our Planet"),
      t(770156, "Um Anjo em Nossas Vidas", "Lucy Shimmers and the Prince of Peace"),
      t(576712, "Everybody’s Everything"),
      t(620249, "A Lenda de Hei", "The Legend of Hei"),
      t(324857, "Homem-Aranha: No Aranhaverso", "Spider-Man: Into the Spider-Verse"),
      t(539, "Psicose", "Psycho"),
      t(510, "Um Estranho no Ninho", "One Flew Over the Cuckoo's Nest"),
      t(378064, "A Voz do Silêncio", "A Silent Voice: The Movie"),
      t(359364, "Humano: Uma Viagem Pela Vida", "Human"),
      t(40096, "O Auto da Compadecida", "A Dog's Will"),
      t(1891, "Guerra nas Estrelas: O Império Contra-Ataca", "The Empire Strikes Back"),
      t(4935, "O Castelo Animado", "Howl's Moving Castle"),
      t(255709, "Esperança", "Hope"),
      t(12493, "Céu e Inferno", "High and Low"),
      t(807, "Seven - Os Sete Crimes Capitais", "Se7en"),
      t(244786, "Whiplash: Em Busca da Perfeição", "Whiplash"),
      t(696374, "O Inferno de Gabriel", "Gabriel's Inferno"),
      t(27205, "A Origem", "Inception"),
      t(24128, "Stop Making Sense"),
      t(423, "O Pianista", "The Pianist"),
      t(1383731, "Vingadora", "Protector"),
      t(311, "Era Uma Vez na América", "Once Upon a Time in America"),
      t(1419406, "Operação Sombra", "The Shadow's Edge"),
      t(274, "O Silêncio dos Inocentes", "The Silence of the Lambs"),
      t(569094, "Homem-Aranha: Através do Aranhaverso", "Spider-Man: Across the Spider-Verse"),
      t(1058694, "Radical: Ensinamentos de Um Professor", "Radical"),
      t(553512, "BTS - Burn the Stage: The Movie", "Burn the Stage: The Movie"),
      t(724089, "O Inferno de Gabriel - Parte 2", "Gabriel's Inferno: Part II"),
      t(567, "Janela Indiscreta", "Rear Window"),
      t(105, "De Volta para o Futuro", "Back to the Future"),
      t(73, "A Outra História Americana", "American History X"),
      t(128, "Princesa Mononoke", "Princess Mononoke"),
      t(761053, "O Inferno de Gabriel - Parte 3", "Gabriel's Inferno: Part III"),
      t(1412113, "Round 6: Temporada 2 - Making Of", "Squid Game: Making Season 2"),
      t(1330021, "Criaturas Extraordinariamente Brilhantes", "Remarkably Bright Creatures"),
      t(3782, "Viver", "Ikiru"),
      t(1184918, "Robô Selvagem", "The Wild Robot"),
      t(396194, "Ennio, o Maestro", "Ennio"),
      t(533514, "Violet Evergarden: O Filme", "Violet Evergarden: The Movie"),
      t(10494, "Perfect Blue"),
      t(207, "Sociedade dos Poetas Mortos", "Dead Poets Society"),
      t(101, "O Profissional", "Léon: The Professional"),
      t(1317149, "Eu Juro", "I Swear"),
      t(3082, "Tempos Modernos", "Modern Times"),
      t(372754, "Colegas de Classe", "Dou kyu sei – Classmates"),
      t(914, "O Grande Ditador", "The Great Dictator"),
      t(803, "Noite e Neblina", "Night and Fog"),
      t(611291, "BTS: Bring The Soul - O Filme", "Bring the Soul: The Movie"),
      t(1585, "A Felicidade Não Se Compra", "It's a Wonderful Life"),
      t(614945, "Mensagens para Isabelle", "Voicemails for Isabelle"),
      t(77338, "Intocáveis", "The Intouchables"),
      t(599, "Crepúsculo dos Deuses", "Sunset Boulevard"),
      t(42269, "Nós Que Nos Amávamos Tanto", "We All Loved Each Other So Much"),
      t(1356039, "Contra-Ataque", "Counterattack"),
      t(654299, "Out of the Clear Blue Sky"),
      t(603, "Matrix", "The Matrix"),
      t(820067, "The Quintessential Quintuplets: O Filme", "The Quintessential Quintuplets Movie"),
    ],
  },
];

export function getCuratedList(slug: string): CuratedList | undefined {
  return CURATED_LISTS.find((l) => l.slug === slug);
}
