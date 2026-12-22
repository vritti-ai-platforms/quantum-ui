const objectWithHasOwn = Object as ObjectConstructor & { hasOwn(target: object, key: PropertyKey): boolean };

// Whether the caller passed the prop at all, even as undefined: a picker given `value` is controlled
export const hasOwnProp = (props: object, key: string) => objectWithHasOwn.hasOwn(props, key);
