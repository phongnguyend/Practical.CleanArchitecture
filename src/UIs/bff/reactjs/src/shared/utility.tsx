export const updateObject = <T extends object, U extends object>(
  oldObject: T,
  updatedProperties: U,
) => {
  return {
    ...oldObject,
    ...updatedProperties,
  };
};

interface ValidationRules {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  isEmail?: boolean;
  isNumeric?: boolean;
}

export const checkValidity = (input: unknown, rules?: ValidationRules) => {
  const value = input == null ? "" : String(input);
  const rs = {
    isValid: true,
    required: false,
    minLength: false,
    maxLength: false,
    email: false,
    numeric: false,
  };
  if (!rules) {
    return rs;
  }

  if (rules.required) {
    rs.isValid = (value || "").trim() !== "";
    if (!rs.isValid) {
      rs.required = true;
      return rs;
    }
  }

  if (rules.minLength) {
    rs.isValid = value.length >= rules.minLength;
    if (!rs.isValid) {
      rs.minLength = true;
      return rs;
    }
  }

  if (rules.maxLength) {
    rs.isValid = value.length <= rules.maxLength;
    if (!rs.isValid) {
      rs.maxLength = true;
      return rs;
    }
  }

  if (rules.isEmail) {
    const pattern =
      /[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?/;
    rs.isValid = pattern.test(value);
    if (!rs.isValid) {
      rs.email = true;
      return rs;
    }
  }

  if (rules.isNumeric) {
    const pattern = /^\d+$/;
    rs.isValid = pattern.test(value);
    if (!rs.isValid) {
      rs.numeric = true;
      return rs;
    }
  }

  return rs;
};
