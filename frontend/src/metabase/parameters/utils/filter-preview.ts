import _ from "underscore";

import type {
  FilterImpactPreview,
  FilterPreviewCardImpact,
  FilterPreviewIssueType,
  FilterPreviewParameterChange,
  FilterPreviewValidation,
} from "metabase-types/api";
import type {
  Card,
  Dashboard,
  DashboardCard,
  DashboardParameterMapping,
  Parameter,
  ParameterId,
  ParameterTarget,
  ParameterValueOrArray,
  QuestionDashboardCard,
  StoreDashcard,
} from "metabase-types/api";
import {
  isActionDashCard,
  isQuestionDashCard,
  isVirtualDashCard,
} from "metabase/utils/dashboard";

export function isParameterValueEqual(
  a: ParameterValueOrArray | null | undefined,
  b: ParameterValueOrArray | null | undefined,
): boolean {
  if (a == null && b == null) {
    return true;
  }
  if (a == null || b == null) {
    return false;
  }
  return _.isEqual(a, b);
}

export function getParameterTypeCategory(parameterType: string): string {
  if (parameterType.startsWith("date/")) {
    return "date";
  }
  if (parameterType.startsWith("number/")) {
    return "number";
  }
  if (parameterType.startsWith("string/")) {
    return "string";
  }
  if (parameterType === "id" || parameterType === "category") {
    return "id";
  }
  if (parameterType === "boolean/=") {
    return "boolean";
  }
  return "unknown";
}

export function isCardSupportedForParameter(
  card: Card,
  parameter: Parameter,
): boolean {
  if (!card.dataset_query) {
    return false;
  }

  const queryType =
    typeof card.dataset_query === "object" && "type" in card.dataset_query
      ? card.dataset_query.type
      : null;

  if (!queryType) {
    return false;
  }

  const paramCategory = getParameterTypeCategory(parameter.type);

  if (queryType === "query") {
    return paramCategory !== "unknown";
  }

  if (queryType === "native") {
    return true;
  }

  return false;
}

export function getDashcardMappingForParameter(
  dashcard: QuestionDashboardCard,
  parameterId: ParameterId,
): DashboardParameterMapping | undefined {
  return dashcard.parameter_mappings?.find(
    (mapping) => mapping.parameter_id === parameterId,
  );
}

export function buildParameterChange(
  parameter: Parameter,
  currentValue: ParameterValueOrArray | null | undefined,
  newValue: ParameterValueOrArray | null | undefined,
): FilterPreviewParameterChange {
  return {
    parameterId: parameter.id,
    parameterName: parameter.name,
    parameterType: parameter.type,
    newValue,
    previousValue: currentValue,
    hasValueChanged: !isParameterValueEqual(currentValue, newValue),
  };
}

export function buildCardImpact(
  dashcard: StoreDashcard,
  changedParameters: Parameter[],
  currentValues: Record<ParameterId, ParameterValueOrArray | null | undefined>,
  newValues: Record<ParameterId, ParameterValueOrArray | null | undefined>,
): FilterPreviewCardImpact {
  const cardName =
    dashcard.card.name ||
    (dashcard.visualization_settings?.virtual_card?.display === "heading"
      ? "Heading"
      : dashcard.visualization_settings?.virtual_card?.display === "text"
        ? "Text"
        : "Card");

  const issues: FilterPreviewIssueType[] = [];
  let isAffected = false;
  let canRespond = true;
  let hasMapping = false;
  let mappingTarget: ParameterTarget | undefined;

  if (isVirtualDashCard(dashcard)) {
    canRespond = false;
    issues.push("card_not_supported");
  } else if (isActionDashCard(dashcard)) {
    canRespond = false;
    issues.push("card_not_supported");
  } else if (isQuestionDashCard(dashcard)) {
    for (const parameter of changedParameters) {
      const mapping = getDashcardMappingForParameter(dashcard, parameter.id);

      if (mapping) {
        hasMapping = true;
        mappingTarget = mapping.target;
        isAffected = true;

        if (!isCardSupportedForParameter(dashcard.card, parameter)) {
          canRespond = false;
          issues.push("type_mismatch");
        }
      }
    }
  }

  return {
    dashcardId: dashcard.id,
    cardId: dashcard.card_id ?? -1,
    cardName,
    isAffected,
    canRespond,
    hasMapping,
    mappingTarget,
    issues,
  };
}

export function buildFilterImpactPreview(
  dashboard: Dashboard | null | undefined,
  dashcards: Record<string | number, StoreDashcard>,
  parameters: Parameter[],
  currentValues: Record<ParameterId, ParameterValueOrArray | null | undefined>,
  draftValues: Record<ParameterId, ParameterValueOrArray | null | undefined>,
): FilterImpactPreview | null {
  if (!dashboard) {
    return null;
  }

  const changedParameters = parameters.filter((p) => {
    const current = currentValues[p.id];
    const draft = draftValues[p.id];
    return !isParameterValueEqual(current, draft);
  });

  const parameterChanges: FilterPreviewParameterChange[] = changedParameters.map(
    (p) =>
      buildParameterChange(p, currentValues[p.id], draftValues[p.id]),
  );

  const dashcardList = Object.values(dashcards).filter(
    (dc) => !dc.isRemoved,
  );

  const cardImpacts: FilterPreviewCardImpact[] = dashcardList.map((dc) =>
    buildCardImpact(dc, changedParameters, currentValues, draftValues),
  );

  const affectedCards = cardImpacts.filter((c) => c.isAffected);
  const unaffectedCards = cardImpacts.filter(
    (c) => !c.isAffected && isQuestionDashCard(c as unknown as DashboardCard),
  );
  const cardsWithIssues = cardImpacts.filter((c) => c.issues.length > 0);

  const validations: FilterPreviewValidation[] = changedParameters.map(
    (p) => {
      const paramIssues: { type: FilterPreviewIssueType; message: string }[] = [];

      const affectedCardsForParam = affectedCards.filter((card) => {
        const dashcard = dashcards[card.dashcardId];
        if (!dashcard || !isQuestionDashCard(dashcard)) {
          return false;
        }
        return !!getDashcardMappingForParameter(dashcard, p.id);
      });

      const cardsWithMappingIssues = affectedCardsForParam.filter(
        (c) => c.issues.length > 0,
      );

      if (cardsWithMappingIssues.length > 0) {
        for (const card of cardsWithMappingIssues) {
          for (const issue of card.issues) {
            if (issue === "type_mismatch") {
              paramIssues.push({
                type: "type_mismatch",
                message: `Card "${card.cardName}" has a type mismatch for parameter "${p.name}"`,
              });
            }
          }
        }
      }

      const allMappedCards = dashcardList.filter((dc) => {
        if (!isQuestionDashCard(dc)) {
          return false;
        }
        return !!getDashcardMappingForParameter(dc, p.id);
      });

      if (changedParameters.includes(p) && allMappedCards.length === 0) {
        paramIssues.push({
          type: "mapping_missing",
          message: `Parameter "${p.name}" has no mappings to any cards`,
        });
      }

      return {
        isValid: paramIssues.length === 0,
        parameterId: p.id,
        parameterName: p.name,
        issues: paramIssues,
      };
    },
  );

  const canApply =
    changedParameters.length > 0 &&
    validations.every((v) => v.isValid || v.issues.length === 0);

  const hasMappingIssues = validations.some((v) =>
    v.issues.some((i) => i.type === "mapping_missing"),
  );

  return {
    dashboardId: dashboard.id,
    parameters: parameterChanges,
    affectedCards,
    unaffectedCards,
    cardsWithIssues,
    validations,
    canApply,
    hasAffectedCards: affectedCards.length > 0,
    hasUnaffectedCards: unaffectedCards.length > 0,
    hasMappingIssues,
  };
}
