import type {
  Dashboard,
  Parameter,
  StoreDashcard,
} from "metabase-types/api";

import {
  buildFilterImpactPreview,
  isParameterValueEqual,
} from "./filter-preview";

describe("filter-preview core behavior", () => {
  const dashboard: Dashboard = {
    id: 1,
    name: "Test Dashboard",
    parameters: [],
    dashcards: [],
    tabs: [],
  };

  const dateParameter: Parameter = {
    id: "date1",
    name: "Date Filter",
    type: "date/range",
  };

  const categoryParameter: Parameter = {
    id: "cat1",
    name: "Category Filter",
    type: "id",
  };

  const numberParameter: Parameter = {
    id: "num1",
    name: "Number Filter",
    type: "number/=",
  };

  const createMappedCard = (
    id: number,
    name: string,
    paramIds: string[],
  ): StoreDashcard => ({
    id,
    card_id: id * 100,
    card: {
      id: id * 100,
      name,
      dataset_query: { type: "query" },
      display: "table",
    },
    parameter_mappings: paramIds.map((paramId) => ({
      parameter_id: paramId,
      card_id: id * 100,
      target: ["dimension", ["field", id, null]],
    })),
    isRemoved: false,
  } as unknown as StoreDashcard);

  const createVirtualCard = (id: number, name: string): StoreDashcard => ({
    id,
    card_id: id * 100,
    card: {
      id: id * 100,
      name,
      dataset_query: { type: "query" },
      display: "heading",
    },
    visualization_settings: { virtual_card: { display: "heading" } },
    parameter_mappings: [],
    isRemoved: false,
  } as unknown as StoreDashcard);

  describe("isParameterValueEqual", () => {
    it("should correctly identify equal values", () => {
      expect(isParameterValueEqual(null, null)).toBe(true);
      expect(isParameterValueEqual("test", "test")).toBe(true);
      expect(isParameterValueEqual(["a", "b"], ["a", "b"])).toBe(true);
    });

    it("should correctly identify different values", () => {
      expect(isParameterValueEqual(null, "test")).toBe(false);
      expect(isParameterValueEqual("old", "new")).toBe(false);
      expect(isParameterValueEqual(["a"], ["b"])).toBe(false);
    });
  });

  describe("time filter preview", () => {
    it("should identify cards affected by time filter", () => {
      const card1 = createMappedCard(1, "Sales Report", ["date1"]);
      const card2 = createMappedCard(2, "Unrelated", []);
      const dashcards = { 1: card1, 2: card2 };

      const preview = buildFilterImpactPreview(
        { ...dashboard, parameters: [dateParameter] },
        dashcards,
        [dateParameter],
        { date1: "2024-01-01" },
        { date1: "2024-02-01" },
      );

      expect(preview).not.toBeNull();
      expect(preview?.affectedCards).toHaveLength(1);
      expect(preview?.affectedCards[0].cardName).toBe("Sales Report");
      expect(preview?.hasAffectedCards).toBe(true);
    });
  });

  describe("category filter preview", () => {
    it("should identify cards affected by category filter", () => {
      const card1 = createMappedCard(1, "By Category", ["cat1"]);
      const card2 = createMappedCard(2, "Other", []);
      const dashcards = { 1: card1, 2: card2 };

      const preview = buildFilterImpactPreview(
        { ...dashboard, parameters: [categoryParameter] },
        dashcards,
        [categoryParameter],
        { cat1: ["A"] },
        { cat1: ["A", "B"] },
      );

      expect(preview).not.toBeNull();
      expect(preview?.affectedCards).toHaveLength(1);
      expect(preview?.affectedCards[0].cardName).toBe("By Category");
    });
  });

  describe("field mapping missing scenarios", () => {
    it("should detect when parameter has no mappings to any card", () => {
      const card1 = createMappedCard(1, "Unmapped Card", []);
      const dashcards = { 1: card1 };

      const preview = buildFilterImpactPreview(
        { ...dashboard, parameters: [numberParameter] },
        dashcards,
        [numberParameter],
        { num1: 10 },
        { num1: 20 },
      );

      expect(preview).not.toBeNull();
      expect(preview?.hasMappingIssues).toBe(true);
      expect(
        preview?.validations.some((v) =>
          v.issues.some((i) => i.type === "mapping_missing"),
        ),
      ).toBe(true);
    });

    it("should not have mapping issues when parameter is mapped", () => {
      const card1 = createMappedCard(1, "Mapped Card", ["num1"]);
      const dashcards = { 1: card1 };

      const preview = buildFilterImpactPreview(
        { ...dashboard, parameters: [numberParameter] },
        dashcards,
        [numberParameter],
        { num1: 10 },
        { num1: 20 },
      );

      expect(preview).not.toBeNull();
      expect(preview?.hasMappingIssues).toBe(false);
    });
  });

  describe("card not supported scenarios", () => {
    it("should identify virtual cards as not supported", () => {
      const realCard = createMappedCard(1, "Real Card", ["date1"]);
      const virtualCard = createVirtualCard(2, "Heading Card");
      const dashcards = { 1: realCard, 2: virtualCard };

      const preview = buildFilterImpactPreview(
        { ...dashboard, parameters: [dateParameter] },
        dashcards,
        [dateParameter],
        { date1: "2024-01-01" },
        { date1: "2024-02-01" },
      );

      expect(preview).not.toBeNull();
      expect(preview?.cardsWithIssues).toHaveLength(1);
      expect(preview?.cardsWithIssues[0].cardName).toBe("Heading Card");
      expect(preview?.cardsWithIssues[0].issues).toContain(
        "card_not_supported",
      );
    });

    it("should mark affected real cards without issues", () => {
      const realCard = createMappedCard(1, "Real Card", ["date1"]);
      const virtualCard = createVirtualCard(2, "Heading Card");
      const dashcards = { 1: realCard, 2: virtualCard };

      const preview = buildFilterImpactPreview(
        { ...dashboard, parameters: [dateParameter] },
        dashcards,
        [dateParameter],
        { date1: "2024-01-01" },
        { date1: "2024-02-01" },
      );

      expect(preview).not.toBeNull();
      const affectedRealCard = preview?.affectedCards.find(
        (c) => c.cardName === "Real Card",
      );
      expect(affectedRealCard).toBeDefined();
      expect(affectedRealCard?.issues).toEqual([]);
    });
  });

  describe("type mismatch scenarios", () => {
    const unknownParameter: Parameter = {
      id: "uk1",
      name: "Unknown Type",
      type: "unknown/invalid",
    };

    it("should detect type mismatch for unsupported parameter types", () => {
      const card = createMappedCard(1, "Test Card", ["uk1"]);
      const dashcards = { 1: card };

      const preview = buildFilterImpactPreview(
        { ...dashboard, parameters: [unknownParameter] },
        dashcards,
        [unknownParameter],
        { uk1: "value" },
        { uk1: "newValue" },
      );

      expect(preview).not.toBeNull();
      expect(preview?.affectedCards).toHaveLength(1);
      expect(preview?.affectedCards[0].issues).toContain("type_mismatch");
      expect(preview?.cardsWithIssues).toHaveLength(1);
    });
  });

  describe("multi-card mixed scenarios", () => {
    it("should handle mixed affected, unaffected, and unsupported cards", () => {
      const affectedCard1 = createMappedCard(1, "Affected By Date", ["date1"]);
      const affectedCard2 = createMappedCard(2, "Affected By Both", [
        "date1",
        "cat1",
      ]);
      const unaffectedCard = createMappedCard(3, "Unaffected", []);
      const unsupportedCard = createVirtualCard(4, "Heading");

      const dashcards = {
        1: affectedCard1,
        2: affectedCard2,
        3: unaffectedCard,
        4: unsupportedCard,
      };

      const preview = buildFilterImpactPreview(
        {
          ...dashboard,
          parameters: [dateParameter, categoryParameter],
        },
        dashcards,
        [dateParameter, categoryParameter],
        { date1: "2024-01-01", cat1: ["A"] },
        { date1: "2024-02-01", cat1: ["A", "B"] },
      );

      expect(preview).not.toBeNull();
      expect(preview?.parameters).toHaveLength(2);
      expect(preview?.affectedCards).toHaveLength(2);
      expect(preview?.cardsWithIssues).toHaveLength(1);
      expect(preview?.canApply).toBe(true);
    });
  });

  describe("no changes scenarios", () => {
    it("should return null when dashboard is null", () => {
      const preview = buildFilterImpactPreview(null, {}, [], {}, {});
      expect(preview).toBeNull();
    });

    it("should have no changed parameters when values are same", () => {
      const card = createMappedCard(1, "Test", ["date1"]);
      const dashcards = { 1: card };

      const preview = buildFilterImpactPreview(
        { ...dashboard, parameters: [dateParameter] },
        dashcards,
        [dateParameter],
        { date1: "2024-01-01" },
        { date1: "2024-01-01" },
      );

      expect(preview).not.toBeNull();
      expect(preview?.parameters).toHaveLength(0);
      expect(preview?.affectedCards).toHaveLength(0);
      expect(preview?.canApply).toBe(false);
    });
  });

  describe("removed dashcards", () => {
    it("should ignore removed dashcards in preview", () => {
      const removedCard: StoreDashcard = {
        ...createMappedCard(1, "Removed Card", ["date1"]),
        isRemoved: true,
      } as StoreDashcard;
      const activeCard = createMappedCard(2, "Active Card", ["date1"]);
      const dashcards = { 1: removedCard, 2: activeCard };

      const preview = buildFilterImpactPreview(
        { ...dashboard, parameters: [dateParameter] },
        dashcards,
        [dateParameter],
        { date1: "2024-01-01" },
        { date1: "2024-02-01" },
      );

      expect(preview).not.toBeNull();
      expect(preview?.affectedCards).toHaveLength(1);
      expect(preview?.affectedCards[0].cardName).toBe("Active Card");
    });
  });
});
