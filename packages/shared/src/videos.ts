export type Video = {
  id: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  durationSec: number;
};

const video = (id: string, title: string, channelTitle: string, durationSec: number): Video => ({
  id,
  title,
  channelTitle,
  thumbnailUrl: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
  durationSec,
});

/** Stands in for the search until phase 4. The only videos the server knows. */
export const TEST_VIDEOS: Video[] = [
  video(
    "aqz-KE-bpKQ",
    "Big Buck Bunny 60fps 4K - Official Blender Foundation Short Film",
    "Blender",
    635,
  ),
  video("mN0zPOpADL4", "Agent 327: Operation Barbershop", "Blender Studio", 232),
  video("SkVqJ1SGeL0", "Caminandes 3: Llamigos", "Blender", 150),
  video("Z4C82eyhwgU", "Caminandes 2: Gran Dillama - Blender Animated Short", "Blender", 146),
  video("WhWc3b3KhnY", "Spring - Blender Open Movie", "Blender Studio", 464),
  video("eRsGyueVLvQ", "Sintel - Open Movie by Blender Foundation", "Blender", 888),
  video("R6MlUcmOul8", "Tears of Steel - Blender VFX Open Movie", "Blender", 734),
  video("Y-rmzh0PI3c", "Cosmos Laundromat - First Cycle", "Blender", 731),
  video("TLkA0RELQ1g", "Elephants Dream", "Blender", 654),
  video("jNQXAC9IVRw", "Me at the zoo", "jawed", 19),
];
