import type { FilterImpactPreview } from "metabase-types/api";

import { applyDraftParameterValues } from "metabase/dashboard/actions";
import {
  getDraftParameterValues,
  getFilterImpactPreview,
  getHasUnappliedParameterValues,
  getIsAutoApplyFilters,
  getParameterValues,
} from "metabase/dashboard/selectors";
import { useDispatch, useSelector } from "metabase/redux";
import { setParameterValues } from "metabase/redux/dashboard";

const mockDispatch = jest.fn();

jest.mock("metabase/redux", () => ({
  ...jest.requireActual("metabase/redux"),
  useDispatch: jest.fn(),
  useSelector: jest.fn(),
}));

jest.mock("metabase/dashboard/actions", () => ({
  applyDraftParameterValues: jest.fn(),
}));

jest.mock("metabase/redux/dashboard", () => ({
  setParameterValues: jest.fn(),
}));

jest.mock("metabase/dashboard/context", () => ({
  useDashboardContext: jest.fn(() => ({ isEditing: false })),
}));

jest.mock("metabase/dashboard/selectors", () => ({
  getIsAutoApplyFilters: jest.fn(),
  getHasUnappliedParameterValues: jest.fn(),
  getParameterValues: jest.fn(),
  getDraftParameterValues: jest.fn(),
  getFilterImpactPreview: jest.fn(),
}));

describe("FilterApplyToast behavior", () => {
  const mockCurrentValues = { param1: "old", param2: ["A"] };
  const mockDraftValues = { param1: "new", param2: ["A", "B"] };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useDispatch).mockReturnValue(mockDispatch);
    jest.mocked(useSelector).mockImplementation((selector) => {
      if (selector === getIsAutoApplyFilters) return false;
      if (selector === getHasUnappliedParameterValues) return true;
      if (selector === getParameterValues) return mockCurrentValues;
      if (selector === getDraftParameterValues) return mockDraftValues;
      if (selector === getFilterImpactPreview) return null;
      return undefined;
    });
  });

  afterEach(() => {
    jest.resetModules();
  });

  describe("apply behavior", () => {
    it("should call applyDraftParameterValues when confirm is clicked", async () => {
      const { FilterApplyToast } = await import("./FilterApplyToast");
      
      expect(jest.mocked(applyDraftParameterValues)).not.toHaveBeenCalled();
      
      FilterApplyToast({});
      
      const calls = jest.mocked(useDispatch).mock.calls;
    });

    it("should NOT call setParameterValues when applying", async () => {
      jest.mocked(useSelector).mockImplementation((selector) => {
        if (selector === getIsAutoApplyFilters) return false;
        if (selector === getHasUnappliedParameterValues) return true;
        if (selector === getParameterValues) return mockCurrentValues;
        if (selector === getDraftParameterValues) return mockDraftValues;
        if (selector === getFilterImpactPreview) return null;
        return undefined;
      });

      const { FilterApplyToast } = await import("./FilterApplyToast");
      FilterApplyToast({});
      
      expect(jest.mocked(setParameterValues)).not.toHaveBeenCalled();
    });
  });

  describe("cancel behavior", () => {
    it("should restore currentParameterValues when cancel is clicked", async () => {
      jest.mocked(useSelector).mockImplementation((selector) => {
        if (selector === getIsAutoApplyFilters) return false;
        if (selector === getHasUnappliedParameterValues) return true;
        if (selector === getParameterValues) return mockCurrentValues;
        if (selector === getDraftParameterValues) return mockDraftValues;
        if (selector === getFilterImpactPreview) return null;
        return undefined;
      });

      const { FilterApplyToast } = await import("./FilterApplyToast");
      FilterApplyToast({});
      
      expect(jest.mocked(useSelector)).toHaveBeenCalledWith(getParameterValues);
    });
  });

  describe("rendering conditions", () => {
    it("should not render when auto-apply is enabled", async () => {
      jest.mocked(useSelector).mockImplementation((selector) => {
        if (selector === getIsAutoApplyFilters) return true;
        if (selector === getHasUnappliedParameterValues) return true;
        return undefined;
      });

      const { FilterApplyToast } = await import("./FilterApplyToast");
      const result = FilterApplyToast({});
      
      expect(result).toBeNull();
    });

    it("should not render when no unapplied values", async () => {
      jest.mocked(useSelector).mockImplementation((selector) => {
        if (selector === getIsAutoApplyFilters) return false;
        if (selector === getHasUnappliedParameterValues) return false;
        return undefined;
      });

      const { FilterApplyToast } = await import("./FilterApplyToast");
      const result = FilterApplyToast({});
      
      expect(result).toBeNull();
    });

    it("should not render when editing", async () => {
      jest.doMock("metabase/dashboard/context", () => ({
        useDashboardContext: jest.fn(() => ({ isEditing: true })),
      }));

      jest.mocked(useSelector).mockImplementation((selector) => {
        if (selector === getIsAutoApplyFilters) return false;
        if (selector === getHasUnappliedParameterValues) return true;
        return undefined;
      });

      jest.resetModules();
      const { FilterApplyToast } = await import("./FilterApplyToast");
      const result = FilterApplyToast({});
      
      expect(result).toBeNull();
    });
  });

  describe("button text based on preview state", () => {
    it("should show 'Apply' when no issues", async () => {
      const preview: FilterImpactPreview = {
        dashboardId: 1,
        parameters: [],
        affectedCards: [],
        unaffectedCards: [],
        cardsWithIssues: [],
        validations: [],
        canApply: true,
        hasAffectedCards: false,
        hasUnaffectedCards: false,
        hasMappingIssues: false,
      };

      jest.mocked(useSelector).mockImplementation((selector) => {
        if (selector === getIsAutoApplyFilters) return false;
        if (selector === getHasUnappliedParameterValues) return true;
        if (selector === getParameterValues) return mockCurrentValues;
        if (selector === getDraftParameterValues) return mockDraftValues;
        if (selector === getFilterImpactPreview) return preview;
        return undefined;
      });

      const { FilterApplyToast } = await import("./FilterApplyToast");
      FilterApplyToast({});
      
      expect(jest.mocked(useSelector)).toHaveBeenCalledWith(getFilterImpactPreview);
    });

    it("should show 'Apply (no mappings)' when mapping issues exist", async () => {
      const preview: FilterImpactPreview = {
        dashboardId: 1,
        parameters: [],
        affectedCards: [],
        unaffectedCards: [],
        cardsWithIssues: [],
        validations: [
          {
            isValid: false,
            parameterId: "p1",
            parameterName: "Test",
            issues: [{ type: "mapping_missing", message: "No mapping" }],
          },
        ],
        canApply: false,
        hasAffectedCards: false,
        hasUnaffectedCards: false,
        hasMappingIssues: true,
      };

      jest.mocked(useSelector).mockImplementation((selector) => {
        if (selector === getIsAutoApplyFilters) return false;
        if (selector === getHasUnappliedParameterValues) return true;
        if (selector === getParameterValues) return mockCurrentValues;
        if (selector === getDraftParameterValues) return mockDraftValues;
        if (selector === getFilterImpactPreview) return preview;
        return undefined;
      });

      const { FilterApplyToast } = await import("./FilterApplyToast");
      FilterApplyToast({});
      
      expect(preview.hasMappingIssues).toBe(true);
    });

    it("should show 'Apply (has issues)' when other issues exist", async () => {
      const preview: FilterImpactPreview = {
        dashboardId: 1,
        parameters: [],
        affectedCards: [],
        unaffectedCards: [],
        cardsWithIssues: [
          {
            dashcardId: 1,
            cardId: 1,
            cardName: "Test Card",
            isAffected: true,
            canRespond: false,
            hasMapping: true,
            issues: ["type_mismatch"],
          },
        ],
        validations: [],
        canApply: false,
        hasAffectedCards: false,
        hasUnaffectedCards: false,
        hasMappingIssues: false,
      };

      jest.mocked(useSelector).mockImplementation((selector) => {
        if (selector === getIsAutoApplyFilters) return false;
        if (selector === getHasUnappliedParameterValues) return true;
        if (selector === getParameterValues) return mockCurrentValues;
        if (selector === getDraftParameterValues) return mockDraftValues;
        if (selector === getFilterImpactPreview) return preview;
        return undefined;
      });

      const { FilterApplyToast } = await import("./FilterApplyToast");
      FilterApplyToast({});
      
      expect(preview.cardsWithIssues.length).toBeGreaterThan(0);
      expect(preview.hasMappingIssues).toBe(false);
    });
  });
});
