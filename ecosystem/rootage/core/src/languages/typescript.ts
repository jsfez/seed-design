import { camelCase } from "change-case";
import type {
  ComponentSpecDeclaration,
  StateExpression,
  TokenDeclaration,
  TokenLit,
  ValueLit,
  VariantExpression,
} from "../parser/ast";
import { createStringifier as createCssStringifier } from "./css";

interface GradientStopVars {
  color: string;
  position: number;
}

/**
 * 컴포넌트 vars의 property 값.
 * inline gradient는 정적 사용을 위한 CSS 직렬화 문자열(serialized)과
 * 동적 조작을 위한 구조화된 stops를 함께 노출하고, 그 외 값은 평탄화된 CSS 문자열로 표현된다.
 */
type PropertyValue = string | { serialized: string; stops: GradientStopVars[] };

interface TokenDefinition {
  key: string;
  value: string;
  description?: string;
}

interface TokenGroup {
  dir: string;
  code: TokenDefinition[];
}

/**
 * camelCase but preserve underscore between numbers.
 * temporary workaround to avoid x1_5 -> x15
 * @example "color-1_5" -> "color1_5"
 */
function camelCasePreserveUnderscoreBetweenNumbers(input: string) {
  return camelCase(input, {
    mergeAmbiguousCharacters: false,
  })
    .replaceAll(/(\D)_(\d)/g, "$1$2")
    .replaceAll(/(\d)_(\D)/g, "$1$2");
}

function stringifyVariantKey(variants: VariantExpression[]): string {
  const asKebab = variants.map(({ name, value }) => `${name}-${value}`).join("-");

  if (asKebab === "") {
    return "base";
  }

  return camelCase(asKebab, { mergeAmbiguousCharacters: true });
}

function stringifyStateKey(state: StateExpression[]): string {
  return camelCase(state.map((s) => s.value).join("-"));
}

export function createStringifier(options: { prefix?: string } = {}) {
  const cssStringifier = createCssStringifier(options);

  function stringifyProperty(expr: ValueLit | TokenLit): PropertyValue {
    // inline gradient는 정적 사용을 위한 CSS 직렬화 문자열(serialized)과 함께,
    // 동적 조작(예: stop별 calc 보간)을 위한 구조화된 stops를 노출한다. position은 0~1 raw 값을 보존한다.
    // 토큰 참조 gradient는 TokenLit이라 이 분기를 타지 않고 var() 문자열로 유지되어 기존 소비처와 호환된다.
    if (expr.kind === "GradientLit") {
      return {
        serialized: cssStringifier.valueOrToken(expr),
        stops: expr.stops.map((stop) => ({
          color:
            stop.color.kind === "TokenLit"
              ? cssStringifier.tokenReference(stop.color)
              : stop.color.value,
          position: stop.position.value,
        })),
      };
    }

    return cssStringifier.valueOrToken(expr);
  }

  function getComponentSpec(decl: ComponentSpecDeclaration) {
    const body = decl.body;

    const result: Record<
      string,
      Record<string, Record<string, Record<string, PropertyValue>>>
    > = {};

    for (const variantDecl of body) {
      const variantKey = stringifyVariantKey(variantDecl.variants);
      const variant: Record<string, Record<string, Record<string, PropertyValue>>> = {};

      for (const stateDecl of variantDecl.body) {
        const stateKey = stringifyStateKey(stateDecl.states);
        const slot: Record<string, Record<string, PropertyValue>> = {};

        for (const slotDecl of stateDecl.body) {
          const slotKey = slotDecl.slot;
          const property: Record<string, PropertyValue> = {};

          for (const propertyDecl of slotDecl.body) {
            const propertyKey = propertyDecl.property;
            const expr = propertyDecl.value;

            property[propertyKey] = stringifyProperty(expr);
          }

          slot[slotKey] = property;
        }

        variant[stateKey] = slot;
      }

      result[variantKey] = variant;
    }

    return result;
  }

  function getComponentSpecMjs(decl: ComponentSpecDeclaration) {
    const result = getComponentSpec(decl);
    return `export const vars = ${JSON.stringify(result, null, 2)}`;
  }

  function getComponentSpecDts(decl: ComponentSpecDeclaration) {
    const result = getComponentSpec(decl);

    // Build variant value description lookup: variantName -> valueName -> description
    const variantValueDescLookup = new Map<string, Map<string, string>>();
    for (const variant of decl.schema.variants) {
      const valueDescMap = new Map<string, string>();

      for (const value of variant.values) {
        if (value.description === undefined) continue;

        valueDescMap.set(value.name, value.description);
      }

      if (valueDescMap.size === 0) continue;

      variantValueDescLookup.set(variant.name, valueDescMap);
    }

    // Build variant key -> descriptions map from actual variant declarations
    const variantKeyDescMap = new Map<string, string[]>();
    for (const variantDecl of decl.body) {
      const variantKey = stringifyVariantKey(variantDecl.variants);
      const descriptions: string[] = [];

      const isCompound = variantDecl.variants.length > 1;

      for (const variant of variantDecl.variants) {
        const valueDescMap = variantValueDescLookup.get(variant.name);
        const desc = valueDescMap?.get(variant.value);

        if (!desc) continue;

        if (isCompound) {
          descriptions.push(`- \`${variant.name}=${variant.value}\`: ${desc}`);

          continue;
        }

        descriptions.push(desc);
      }

      if (descriptions.length === 0) continue;

      variantKeyDescMap.set(variantKey, descriptions);
    }

    // Slot descriptions
    const slotDescMap = new Map<string, string>();
    for (const slot of decl.schema.slots) {
      if (!slot.description) continue;

      slotDescMap.set(slot.name, slot.description);
    }

    // Property descriptions
    const propertyDescMap = new Map<string, string>();
    for (const slot of decl.schema.slots) {
      for (const prop of slot.properties) {
        if (!prop.description) continue;

        propertyDescMap.set(prop.name, prop.description);
      }
    }

    let json = JSON.stringify(result, null, 2);

    // JSDoc 주입은 JSON 들여쓰기 깊이(variant 2 / slot 6 / property 8칸)로 앵커링한다.
    // ponytail: 앵커 없는 replaceAll은 gradient stops 등 값 내부의 동일 키 텍스트("color"/"position")에도
    // 오주입된다. depth 프리픽스로 해당 선언 라인만 매칭. (vars 구조가 이 고정 깊이라는 가정에 의존)

    // Add JSDoc for variant keys (indent: 2 spaces)
    for (const [key, descriptions] of variantKeyDescMap) {
      const jsdoc = `/**\n   * ${descriptions.join("\n   * ")}\n   */`;
      json = json.replaceAll(`\n  "${key}":`, `\n  ${jsdoc}\n  "${key}":`);
    }

    // Add JSDoc for slots (indent: 6 spaces)
    for (const [key, desc] of slotDescMap) {
      json = json.replaceAll(`\n      "${key}":`, `\n      /** ${desc} */\n      "${key}":`);
    }

    // Add JSDoc for properties (indent: 8 spaces)
    for (const [key, desc] of propertyDescMap) {
      json = json.replaceAll(`\n        "${key}":`, `\n        /** ${desc} */\n        "${key}":`);
    }

    return `export declare const vars: ${json}`;
  }

  function getComponentSpecIndexMjs(decls: ComponentSpecDeclaration[]) {
    const result = decls.map((spec) => {
      return `export { vars as ${camelCase(spec.id, { mergeAmbiguousCharacters: true })} } from "./${spec.id}.mjs";`;
    });

    return result.join("\n");
  }

  function getComponentSpecIndexDts(decls: ComponentSpecDeclaration[]) {
    const result = decls.map((spec) => {
      return `export { vars as ${camelCase(spec.id, { mergeAmbiguousCharacters: true })} } from "./${spec.id}";`;
    });

    return result.join("\n");
  }

  function getTokenGroups(decls: TokenDeclaration[]): TokenGroup[] {
    const groups: Record<string, TokenDeclaration[]> = {};

    // Initialize all groups (including parent groups)
    for (const decl of decls) {
      for (let i = 0; i < decl.token.group.length; i++) {
        const group = decl.token.group.slice(0, i + 1).join("/");
        if (!groups[group]) {
          groups[group] = [];
        }
      }
    }

    // Add declarations to their groups
    for (const decl of decls) {
      const group = decl.token.group.join("/");
      groups[group]!.push(decl);
    }

    return Object.entries(groups).map(([group, groupDecls]) => {
      const definitions = groupDecls.map((decl) => {
        const key = camelCasePreserveUnderscoreBetweenNumbers(decl.token.key);

        if (key.match(/^\d/)) {
          throw new Error(`Token key cannot start with a number: ${decl.token.key}`);
        }

        const value = cssStringifier.tokenReference(decl.token);

        return { key, value, description: decl.description };
      });

      return {
        dir: group,
        code: definitions,
      };
    });
  }

  function generateTokenCode(
    groups: TokenGroup[],
    isDeclaration: boolean,
  ): { path: string; code: string }[] {
    return groups.map(({ dir, code }) => {
      const definitions = code
        .map(({ key, value, description }) => {
          const exportKeyword = isDeclaration ? "export declare const" : "export const";
          const jsdoc = isDeclaration && description ? `/** ${description} */\n` : "";
          return `${jsdoc}${exportKeyword} ${key} = "${value}";`;
        })
        .join("\n");

      const reExports = groups
        .filter(
          (g) =>
            g.dir.startsWith(`${dir}/`) && g.dir.split("/").length === dir.split("/").length + 1,
        )
        .map((g) => {
          const isTargetNested = groups.some((x) => x.dir.startsWith(`${g.dir}/`));
          const name = g.dir.replace(`${dir}/`, "");
          const relativePath = isTargetNested ? `${name}/index` : name;
          return `export * as ${camelCase(name)} from "./${isDeclaration ? name : `${relativePath}.mjs`}";`;
        })
        .join("\n");

      const path = isDeclaration
        ? reExports
          ? `${dir}/index.d.ts`
          : `${dir}.d.ts`
        : reExports
          ? `${dir}/index.mjs`
          : `${dir}.mjs`;

      return {
        path,
        code: [definitions, reExports].filter(Boolean).join("\n\n"),
      };
    });
  }

  function getTokenMjs(decls: TokenDeclaration[]): { path: string; code: string }[] {
    const groups = getTokenGroups(decls);
    return generateTokenCode(groups, false);
  }

  function getTokenDts(decls: TokenDeclaration[]): { path: string; code: string }[] {
    const groups = getTokenGroups(decls);
    return generateTokenCode(groups, true);
  }

  return {
    getComponentSpecMjs,
    getComponentSpecDts,
    getComponentSpecIndexMjs,
    getComponentSpecIndexDts,
    getTokenMjs,
    getTokenDts,
  };
}
