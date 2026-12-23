// Own line icons on a 20 x 20 grid.
const SHAPES = {
  search: "M9 3.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11ZM13 13l4 4",
  tree: "M5 3v11.5h5M5 7.5h5M13 7.5h3M13 14.5h3",
  list: "M7.5 5H17M7.5 10H17M7.5 15H17M3.5 5h.01M3.5 10h.01M3.5 15h.01",
  compare: "M4 6.5h11M12 3.5l3 3-3 3M16 13.5H5M8 10.5l-3 3 3 3",
  book: "M4 4.5c2-1 4-1 6 .5 2-1.500 4-1.500 6-.5V16c-2-1-4-1-6 .5-2-1.500-4-1.500-6-.5ZM10 5v11.500",
  home: "M3.500 9.500 10 4l6.500 5.500M5.500 8.500V16h9V8.500",
  star: "M10 3.200l2.100 4.300 4.700.7-3.400 3.300.8 4.700L10 14l-4.200 2.200.8-4.700L3.200 8.200l4.700-.7Z",
  up: "M5 12l5-5 5 5",
  down: "M5 8l5 5 5-5",
  file: "M5.500 3h6l3.500 3.500V17h-9.500ZM11.500 3v3.500H15",
} as const;
export type Icon = keyof typeof SHAPES;

const NS = "http://www.w3.org/2000/svg";
export function icon(name: Icon): SVGElement {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", SHAPES[name]);
  svg.append(path);
  return svg;
}
