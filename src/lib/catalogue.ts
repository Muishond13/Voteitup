import type { Title } from "./types";

/**
 * Sample catalogue used in demo mode, standing in for TMDB search until a TMDB
 * API key is connected. Posters are plain colour blocks.
 */
export const SAMPLE_TITLES: Title[] = [
  { id: "m-dune2", mediaType: "movie", title: "Dune: Part Two", year: 2024, genres: ["Sci-fi", "Adventure"], runtimeMin: 166, tint: "#F4D9B5", synopsis: "Paul Atreides joins the Fremen and seeks revenge on the people who destroyed his family." },
  { id: "m-dune", mediaType: "movie", title: "Dune", year: 2021, genres: ["Sci-fi", "Adventure"], runtimeMin: 155, tint: "#E9E2C9", synopsis: "A noble family takes control of the desert planet Arrakis, the only source of a precious spice." },
  { id: "t-shogun", mediaType: "tv", title: "Shōgun", year: 2024, genres: ["Drama", "History"], seasons: 1, tint: "#E6D3D3", synopsis: "An English navigator is shipwrecked in feudal Japan and drawn into a struggle for power." },
  { id: "t-bear", mediaType: "tv", title: "The Bear", year: 2022, genres: ["Drama", "Comedy"], seasons: 3, tint: "#D6E4F0", synopsis: "A young chef returns home to run his family's struggling sandwich shop in Chicago." },
  { id: "m-oppenheimer", mediaType: "movie", title: "Oppenheimer", year: 2023, genres: ["Drama", "History"], runtimeMin: 180, tint: "#E9E2C9", synopsis: "The story of the physicist who led the project to build the first atomic bomb." },
  { id: "m-pastlives", mediaType: "movie", title: "Past Lives", year: 2023, genres: ["Drama", "Romance"], runtimeMin: 106, tint: "#D7F0E4", synopsis: "Two childhood friends reconnect decades later and wonder what might have been." },
  { id: "t-slowhorses", mediaType: "tv", title: "Slow Horses", year: 2022, genres: ["Thriller", "Drama"], seasons: 4, tint: "#E4E1EC", synopsis: "A team of disgraced British spies stumbles into cases the main service would rather avoid." },
  { id: "t-severance", mediaType: "tv", title: "Severance", year: 2022, genres: ["Sci-fi", "Thriller"], seasons: 2, tint: "#DCE6FB", synopsis: "Office workers have their work and home memories surgically separated." },
  { id: "m-insideout2", mediaType: "movie", title: "Inside Out 2", year: 2024, genres: ["Animation", "Family"], runtimeMin: 96, tint: "#FDE7C8", synopsis: "New emotions arrive in Riley's mind as she becomes a teenager." },
  { id: "m-anatomy", mediaType: "movie", title: "Anatomy of a Fall", year: 2023, genres: ["Drama", "Mystery"], runtimeMin: 151, tint: "#D6E4F0", synopsis: "A writer stands trial after her husband is found dead outside their remote chalet." },
  { id: "t-lastofus", mediaType: "tv", title: "The Last of Us", year: 2023, genres: ["Drama", "Sci-fi"], seasons: 2, tint: "#D7F0E4", synopsis: "A smuggler escorts a teenage girl across a United States changed by a fungal outbreak." },
  { id: "m-poorthings", mediaType: "movie", title: "Poor Things", year: 2023, genres: ["Comedy", "Sci-fi"], runtimeMin: 141, tint: "#E6D3D3", synopsis: "A young woman brought back to life by a scientist sets out to see the world." },
  { id: "m-barbie", mediaType: "movie", title: "Barbie", year: 2023, genres: ["Comedy", "Fantasy"], runtimeMin: 114, tint: "#F4D9E8", synopsis: "Barbie leaves her perfect world and discovers what life is like in the real one." },
  { id: "t-succession", mediaType: "tv", title: "Succession", year: 2018, genres: ["Drama"], seasons: 4, tint: "#E9E2C9", synopsis: "The children of a media mogul fight over who will take control of the family company." },
  { id: "m-spiderverse", mediaType: "movie", title: "Spider-Man: Across the Spider-Verse", year: 2023, genres: ["Animation", "Action"], runtimeMin: 140, tint: "#F4D9E8", synopsis: "Miles Morales travels across the multiverse and meets a society of Spider-People." },
  { id: "t-bluey", mediaType: "tv", title: "Bluey", year: 2018, genres: ["Animation", "Family"], seasons: 3, tint: "#DCE6FB", synopsis: "A playful Blue Heeler puppy turns everyday family life into games and adventures." },
  { id: "m-topgun", mediaType: "movie", title: "Top Gun: Maverick", year: 2022, genres: ["Action", "Drama"], runtimeMin: 131, tint: "#D6E4F0", synopsis: "A veteran navy pilot returns to train a group of young graduates for a dangerous mission." },
  { id: "t-wednesday", mediaType: "tv", title: "Wednesday", year: 2022, genres: ["Comedy", "Mystery"], seasons: 2, tint: "#E4E1EC", synopsis: "Wednesday Addams investigates a mystery while at a school for outcasts." },
  { id: "m-everything", mediaType: "movie", title: "Everything Everywhere All at Once", year: 2022, genres: ["Sci-fi", "Comedy"], runtimeMin: 139, tint: "#FDE7C8", synopsis: "A laundromat owner must connect with versions of herself in other universes." },
  { id: "t-thecrown", mediaType: "tv", title: "The Crown", year: 2016, genres: ["Drama", "History"], seasons: 6, tint: "#E6D3D3", synopsis: "The reign of Queen Elizabeth II, from her wedding to the early 2000s." },
];

export function findTitle(id: string): Title | undefined {
  return SAMPLE_TITLES.find((t) => t.id === id);
}

export function searchTitles(query: string): Title[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return SAMPLE_TITLES.filter((t) => t.title.toLowerCase().includes(q)).slice(0, 10);
}
