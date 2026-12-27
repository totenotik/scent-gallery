import { articleTitle, articlePath } from "../article";
import { materials } from "../materials";

// Only articles with a public route in the same release belong here.
export const stories = {
  ...materials,
  bases: {
    path: articlePath,
    h1: articleTitle,
    cover: "/bases-diffuser.webp",
    category: "Основы и добавки",
  },
};
