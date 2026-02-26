export type Station = {
  id: string;
  name: string;
  lines: string[];
  elevator: "working" | "outage" | "none" | "unknown";
  outageNote?: string;
  district: string;
};

export type BaseStation = Omit<Station, "elevator" | "outageNote">;

const fullLineStations: Record<string, string[]> = {
  U1: [
    "Warschauer Straße",
    "Schlesisches Tor",
    "Görlitzer Bahnhof",
    "Kottbusser Tor",
    "Prinzenstraße",
    "Hallesches Tor",
    "Möckernbrücke",
    "Gleisdreieck",
    "Kurfürstenstraße",
    "Nollendorfplatz",
    "Wittenbergplatz",
    "Kurfürstendamm",
    "Uhlandstraße",
  ],
  U2: [
    "Pankow",
    "Vinetastraße",
    "Schönhauser Allee",
    "Eberswalder Straße",
    "Senefelderplatz",
    "Rosa-Luxemburg-Platz",
    "Alexanderplatz",
    "Klosterstraße",
    "Märkisches Museum",
    "Spittelmarkt",
    "Hausvogteiplatz",
    "Stadtmitte",
    "Mohrenstraße",
    "Potsdamer Platz",
    "Mendelssohn-Bartholdy-Park",
    "Gleisdreieck",
    "Bülowstraße",
    "Nollendorfplatz",
    "Wittenbergplatz",
    "Zoologischer Garten",
    "Ernst-Reuter-Platz",
    "Deutsche Oper",
    "Bismarckstraße",
    "Sophie-Charlotte-Platz",
    "Kaiserdamm",
    "Messe Nord/ICC",
    "Theodor-Heuss-Platz",
    "Neu-Westend",
    "Olympia-Stadion",
    "Ruhleben",
  ],
  U3: [
    "Warschauer Straße",
    "Schlesisches Tor",
    "Görlitzer Bahnhof",
    "Kottbusser Tor",
    "Prinzenstraße",
    "Hallesches Tor",
    "Möckernbrücke",
    "Gleisdreieck",
    "Kurfürstenstraße",
    "Nollendorfplatz",
    "Wittenbergplatz",
    "Augsburger Straße",
    "Spichernstraße",
    "Hohenzollernplatz",
    "Fehrbelliner Platz",
    "Heidelberger Platz",
    "Rüdesheimer Platz",
    "Breitenbachplatz",
    "Podbielskiallee",
    "Dahlem-Dorf",
    "Freie Universität",
    "Oskar-Helene-Heim",
    "Onkel Toms Hütte",
    "Krumme Lanke",
  ],
  U4: [
    "Nollendorfplatz",
    "Viktoria-Luise-Platz",
    "Bayerischer Platz",
    "Rathaus Schöneberg",
    "Innsbrucker Platz",
  ],
  U5: [
    "Hönow",
    "Louis-Lewin-Straße",
    "Hellersdorf",
    "Cottbusser Platz",
    "Kienberg",
    "Kaulsdorf-Nord",
    "Wuhletal",
    "Elsterwerdaer Platz",
    "Biesdorf-Süd",
    "Tierpark",
    "Friedrichsfelde",
    "Lichtenberg",
    "Magdalenenstraße",
    "Frankfurter Allee",
    "Samariterstraße",
    "Frankfurter Tor",
    "Weberwiese",
    "Strausberger Platz",
    "Schillingstraße",
    "Alexanderplatz",
    "Rotes Rathaus",
    "Museumsinsel",
    "Unter den Linden",
    "Brandenburger Tor",
    "Bundestag",
    "Hauptbahnhof",
  ],
  U6: [
    "Alt-Tegel",
    "Borsigwerke",
    "Holzhauser Straße",
    "Otisstraße",
    "Scharnweberstraße",
    "Kurt-Schumacher-Platz",
    "Afrikanische Straße",
    "Rehberge",
    "Seestraße",
    "Leopoldplatz",
    "Wedding",
    "Reinickendorfer Straße",
    "Schwartzkopffstraße",
    "Naturkundemuseum",
    "Oranienburger Tor",
    "Friedrichstraße",
    "Unter den Linden",
    "Stadtmitte",
    "Kochstraße",
    "Hallesches Tor",
    "Mehringdamm",
    "Platz der Luftbrücke",
    "Paradestraße",
    "Tempelhof",
    "Alt-Tempelhof",
    "Kaiserin-Augusta-Straße",
    "Ullsteinstraße",
    "Westphalweg",
    "Alt-Mariendorf",
  ],
  U7: [
    "Rathaus Spandau",
    "Altstadt Spandau",
    "Zitadelle",
    "Haselhorst",
    "Paulsternstraße",
    "Rohrdamm",
    "Siemensdamm",
    "Halemweg",
    "Jakob-Kaiser-Platz",
    "Jungfernheide",
    "Mierendorffplatz",
    "Richard-Wagner-Platz",
    "Bismarckstraße",
    "Wilmersdorfer Straße",
    "Charlottenburg",
    "Adenauerplatz",
    "Konstanzer Straße",
    "Fehrbelliner Platz",
    "Blissestraße",
    "Berliner Straße",
    "Bayerischer Platz",
    "Eisenacher Straße",
    "Kleistpark",
    "Yorckstraße",
    "Mehringdamm",
    "Gneisenaustraße",
    "Südstern",
    "Hermannplatz",
    "Rathaus Neukölln",
    "Karl-Marx-Straße",
    "Neukölln",
    "Grenzallee",
    "Blaschkoallee",
    "Parchimer Allee",
    "Britz-Süd",
    "Johannisthaler Chaussee",
    "Lipschitzallee",
    "Wutzkyallee",
    "Zwickauer Damm",
    "Rudow",
  ],
  U8: [
    "Wittenau",
    "Rathaus Reinickendorf",
    "Karl-Bonhoeffer-Nervenklinik",
    "Lindauer Allee",
    "Paracelsus-Bad",
    "Residenzstraße",
    "Franz-Neumann-Platz",
    "Osloer Straße",
    "Pankstraße",
    "Gesundbrunnen",
    "Voltastraße",
    "Bernauer Straße",
    "Rosenthaler Platz",
    "Weinmeisterstraße",
    "Alexanderplatz",
    "Jannowitzbrücke",
    "Heinrich-Heine-Straße",
    "Moritzplatz",
    "Kottbusser Tor",
    "Schönleinstraße",
    "Hermannplatz",
    "Boddinstraße",
    "Leinestraße",
    "Hermannstraße",
  ],
  U9: [
    "Osloer Straße",
    "Nauener Platz",
    "Leopoldplatz",
    "Amrumer Straße",
    "Westhafen",
    "Birkenstraße",
    "Turmstraße",
    "Hansaplatz",
    "Zoologischer Garten",
    "Kurfürstendamm",
    "Spichernstraße",
    "Güntzelstraße",
    "Berliner Straße",
    "Bundesplatz",
    "Friedrich-Wilhelm-Platz",
    "Walther-Schreiber-Platz",
    "Schloßstraße",
    "Rathaus Steglitz",
  ],
};

function stationIdFromName(name: string) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const stationMetadata: Record<
  string,
  Partial<Pick<BaseStation, "district">>
> = {
  Alexanderplatz: { district: "Mitte" },
  Gesundbrunnen: { district: "Mitte" },
  Hermannplatz: { district: "Neukölln" },
  "Potsdamer Platz": { district: "Mitte" },
  "Rathaus Neukölln": { district: "Neukölln" },
  Samariterstraße: { district: "Friedrichshain-Kreuzberg" },
  Yorckstraße: { district: "Tempelhof-Schöneberg" },
};

const stationNameSet = new Set(
  Object.values(fullLineStations).flatMap((lineStations) => lineStations),
);

export const baseStations: BaseStation[] = Array.from(stationNameSet)
  .map((name) => {
    const lines = Object.entries(fullLineStations)
      .filter(([, lineStations]) => lineStations.includes(name))
      .map(([line]) => line);

    const metadata = stationMetadata[name];

    return {
      id: stationIdFromName(name),
      name,
      lines,
      district: metadata?.district ?? "Berlin",
    };
  })
  .sort((left, right) => left.name.localeCompare(right.name, "de"));

export const lineStops: Record<string, string[]> = Object.fromEntries(
  Object.entries(fullLineStations).map(([line, lineStations]) => [
    line,
    lineStations.map((name) => stationIdFromName(name)),
  ]),
);

export const allLines = Object.keys(lineStops);
