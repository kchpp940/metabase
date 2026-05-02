import {
  applyParameters,
  deserializeCardFromQuery,
} from "metabase/common/utils/card";
import {
  createMockCard,
  createMockParameter,
  createMockParameterMapping,
  createMockStructuredDatasetQuery,
} from "metabase-types/api/mocks";
import { utf8_to_b64url } from "metabase/utils/encoding";

describe("deserializeCardFromQuery", () => {
  const MBQL_QUERY = {
    database: 1,
    type: "query",
    query: { "source-table": 2 },
  };
  const CARD_PAYLOAD = {
    dataset_query: MBQL_QUERY,
    display: "bar",
    visualization_settings: {},
  };
  const WRAPPED_B64 = utf8_to_b64url(JSON.stringify(CARD_PAYLOAD));

  it("should strip /question# prefix and decode the payload", () => {
    expect(deserializeCardFromQuery(`/question#${WRAPPED_B64}`)).toEqual(
      CARD_PAYLOAD,
    );
  });
});

describe("applyParameters", () => {
  const CARD_ID = 100;
  const PARAM_ID = "param_1";
  const PARAM_VALUE = ["value1"];
  const MAPPING_TARGET = ["dimension", ["field", 1, null]];

  const createCardWithId = (cardId: number) =>
    createMockCard({
      id: cardId,
      dataset_query: createMockStructuredDatasetQuery(),
    });

  it("should add parameter to datasetQuery.parameters when there is a matching parameter_mapping", () => {
    const card = createCardWithId(CARD_ID);
    const parameters = [createMockParameter({ id: PARAM_ID })];
    const parameterValues = { [PARAM_ID]: PARAM_VALUE };
    const parameterMappings = [
      createMockParameterMapping({
        card_id: CARD_ID,
        parameter_id: PARAM_ID,
        target: MAPPING_TARGET,
      }),
    ];

    const result = applyParameters(
      card,
      parameters,
      parameterValues,
      parameterMappings,
    );

    expect(result.parameters).toHaveLength(1);
    expect(result.parameters[0].id).toBe(PARAM_ID);
    expect(result.parameters[0].value).toEqual(PARAM_VALUE);
    expect(result.parameters[0].target).toEqual(MAPPING_TARGET);
  });

  it("should NOT add parameter to datasetQuery.parameters when there is NO matching parameter_mapping", () => {
    const card = createCardWithId(CARD_ID);
    const parameters = [createMockParameter({ id: PARAM_ID })];
    const parameterValues = { [PARAM_ID]: PARAM_VALUE };
    const parameterMappings = [];

    const result = applyParameters(
      card,
      parameters,
      parameterValues,
      parameterMappings,
    );

    expect(result.parameters).toHaveLength(0);
  });
});
