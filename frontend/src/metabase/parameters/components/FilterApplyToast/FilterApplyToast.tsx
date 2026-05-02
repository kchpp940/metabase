import { useCallback } from "react";
import { t } from "ttag";

import { Toast } from "metabase/common/components/Toaster/Toaster";
import { applyDraftParameterValues } from "metabase/dashboard/actions";
import { useDashboardContext } from "metabase/dashboard/context";
import {
  getDraftParameterValues,
  getFilterImpactPreview,
  getHasUnappliedParameterValues,
  getIsAutoApplyFilters,
  getParameterValues,
} from "metabase/dashboard/selectors";
import { useDispatch, useSelector } from "metabase/redux";
import { setParameterValues } from "metabase/redux/dashboard";

import { getFilterChangeDescription } from "./utils";

interface FilterApplyToastProps {
  position?: "absolute" | "fixed";
}

export function FilterApplyToast({
  position = "absolute",
}: FilterApplyToastProps) {
  const isAutoApplyFilters = useSelector(getIsAutoApplyFilters);
  const hasUnappliedParameterValues = useSelector(
    getHasUnappliedParameterValues,
  );
  const currentParameterValues = useSelector(getParameterValues);
  const draftParameterValues = useSelector(getDraftParameterValues);
  const preview = useSelector(getFilterImpactPreview);

  const { isEditing } = useDashboardContext();

  const dispatch = useDispatch();

  const handleApply = useCallback(() => {
    dispatch(applyDraftParameterValues());
  }, [dispatch]);

  const handleCancel = useCallback(() => {
    dispatch(setParameterValues(currentParameterValues));
  }, [currentParameterValues, dispatch]);

  if (isAutoApplyFilters || !hasUnappliedParameterValues || isEditing) {
    return null;
  }

  const filterChangeDescription = getFilterChangeDescription(
    currentParameterValues,
    draftParameterValues,
  );

  const hasIssues = preview?.cardsWithIssues && preview.cardsWithIssues.length > 0;
  const hasMappingIssues = preview?.hasMappingIssues ?? false;

  let confirmText = t`Apply`;
  if (hasMappingIssues) {
    confirmText = t`Apply (no mappings)`;
  } else if (hasIssues) {
    confirmText = t`Apply (has issues)`;
  }

  return (
    <Toast
      show
      canClose={false}
      data-testid="filter-apply-toast"
      message={filterChangeDescription}
      confirmText={confirmText}
      secondaryText={t`Cancel`}
      confirmAriaLabel={t`Apply filters`}
      secondaryAriaLabel={t`Cancel`}
      onConfirm={handleApply}
      onSecondary={handleCancel}
      style={{
        position,
        bottom: "20px",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 4,
      }}
    />
  );
}
