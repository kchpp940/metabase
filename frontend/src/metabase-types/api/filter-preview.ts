import type {
  CardId,
  DashCardId,
  ParameterId,
  ParameterTarget,
  ParameterValueOrArray,
} from "metabase-types/api";

export type FilterPreviewIssueType =
  | "mapping_missing"
  | "type_mismatch"
  | "card_not_supported"
  | "parameter_invalid";

export interface FilterPreviewCardImpact {
  dashcardId: DashCardId;
  cardId: CardId;
  cardName: string;
  isAffected: boolean;
  canRespond: boolean;
  hasMapping: boolean;
  mappingTarget?: ParameterTarget;
  issues: FilterPreviewIssueType[];
  parameterValue?: ParameterValueOrArray | null;
  previousValue?: ParameterValueOrArray | null;
}

export interface FilterPreviewParameterChange {
  parameterId: ParameterId;
  parameterName: string;
  parameterType: string;
  newValue: ParameterValueOrArray | null | undefined;
  previousValue: ParameterValueOrArray | null | undefined;
  hasValueChanged: boolean;
}

export interface FilterPreviewValidation {
  isValid: boolean;
  parameterId: ParameterId;
  parameterName: string;
  issues: {
    type: FilterPreviewIssueType;
    message: string;
  }[];
}

export interface FilterImpactPreview {
  dashboardId: number | string;
  parameters: FilterPreviewParameterChange[];
  affectedCards: FilterPreviewCardImpact[];
  unaffectedCards: FilterPreviewCardImpact[];
  cardsWithIssues: FilterPreviewCardImpact[];
  validations: FilterPreviewValidation[];
  canApply: boolean;
  hasAffectedCards: boolean;
  hasUnaffectedCards: boolean;
  hasMappingIssues: boolean;
}

export interface GetFilterImpactPreviewRequest {
  dashboardId: number | string;
  parameterValues: Record<ParameterId, ParameterValueOrArray | null | undefined>;
}

export interface GetFilterImpactPreviewResponse extends FilterImpactPreview {}
