import userEvent from "@testing-library/user-event";

import { renderWithProviders, screen } from "__support__/ui";
import { applyDraftParameterValues } from "metabase/dashboard/actions";
import { MockDashboardContext } from "metabase/public/containers/PublicOrEmbeddedDashboard/mock-context";
import {
  createMockDashboardState,
  createMockState,
} from "metabase/redux/store/mocks";
import { setParameterValues } from "metabase/redux/dashboard";

import { FilterApplyToast } from "./FilterApplyToast";

jest.mock("metabase/dashboard/actions", () => ({
  ...jest.requireActual("metabase/dashboard/actions"),
  applyDraftParameterValues: jest.fn(),
}));

jest.mock("metabase/redux/dashboard", () => ({
  ...jest.requireActual("metabase/redux/dashboard"),
  setParameterValues: jest.fn(),
}));

const PARAM_ID = "param_1";
const APPLIED_VALUE = ["applied_value"];
const DRAFT_VALUE = ["draft_value"];

const setup = ({
  parameterValues = {},
  draftParameterValues = {},
}: {
  parameterValues?: Record<string, unknown>;
  draftParameterValues?: Record<string, unknown>;
} = {}) => {
  const state = createMockState({
    dashboard: createMockDashboardState({
      dashboardId: 1,
      dashboards: {
        1: {
          id: 1,
          auto_apply_filters: false,
          dashcards: [],
          parameters: [],
        } as any,
      },
      parameterValues,
      draftParameterValues,
    }),
  });

  return renderWithProviders(
    <MockDashboardContext isEditing={false}>
      <FilterApplyToast />
    </MockDashboardContext>,
    {
      storeInitialState: state,
    },
  );
};

describe("FilterApplyToast", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("Apply button behavior", () => {
    it("should call applyDraftParameterValues when Apply button is clicked", async () => {
      setup({
        parameterValues: { [PARAM_ID]: APPLIED_VALUE },
        draftParameterValues: { [PARAM_ID]: DRAFT_VALUE },
      });

      const applyButton = screen.getByRole("button", { name: "Apply" });
      await userEvent.click(applyButton);

      expect(applyDraftParameterValues).toHaveBeenCalledTimes(1);
      expect(applyDraftParameterValues).toHaveBeenCalledWith();
    });
  });

  describe("Cancel button behavior", () => {
    it("should call setParameterValues with current applied values when Cancel is clicked", async () => {
      const appliedValues = { [PARAM_ID]: APPLIED_VALUE };
      setup({
        parameterValues: appliedValues,
        draftParameterValues: { [PARAM_ID]: DRAFT_VALUE },
      });

      const cancelButton = screen.getByRole("button", { name: "Cancel" });
      await userEvent.click(cancelButton);

      expect(setParameterValues).toHaveBeenCalledTimes(1);
      expect(setParameterValues).toHaveBeenCalledWith(appliedValues);
    });
  });
});
