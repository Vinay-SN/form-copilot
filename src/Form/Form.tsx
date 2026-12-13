import React from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import styles from "./Form.module.scss";

const formSchema = yup.object().shape({
  firstName: yup
    .string()
    .required("First name is required")
    .min(2, "Must be at least 2 characters"),
  lastName: yup
    .string()
    .required("Last name is required")
    .min(2, "Must be at least 2 characters"),
  accountNumber: yup
    .string()
    .required("Account number is required")
    .matches(/^\d{8,12}$/, "Account number must be 8 to 12 digits"),
  ssNumber: yup
    .string()
    .required("SS number is required")
    .matches(/^\d{3}-\d{2}-\d{4}$/, "SS number must follow format XXX-XX-XXXX"),
});

type FormData = yup.InferType<typeof formSchema>;

export const UserForm: React.FC = () => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<FormData>({
    resolver: yupResolver(formSchema),
    mode: "onTouched",
  });

  const onSubmit = (data: FormData) => {
    console.log("Form Submitted Successfully:", data);
    alert("Form submitted successfully!");
    reset();
  };

  return (
    <div className={styles.formCard}>
      <h2 className={styles.title}>Account Registration</h2>
      <p className={styles.subtitle}>
        Please fill in your details to process your application.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        {/* First & Last Name Row */}
        <div className={styles.row}>
          <div className={styles.fieldGroup}>
            <label className={styles.label} htmlFor="firstName">
              First Name
            </label>
            <input
              id="firstName"
              type="text"
              placeholder="e.g. John"
              className={`${styles.input} ${errors.firstName ? styles.inputError : ""}`}
              {...register("firstName")}
            />
            {errors.firstName && (
              <span className={styles.errorMessage}>
                {errors.firstName.message}
              </span>
            )}
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.label} htmlFor="lastName">
              Last Name
            </label>
            <input
              id="lastName"
              type="text"
              placeholder="e.g. Doe"
              className={`${styles.input} ${errors.lastName ? styles.inputError : ""}`}
              {...register("lastName")}
            />
            {errors.lastName && (
              <span className={styles.errorMessage}>
                {errors.lastName.message}
              </span>
            )}
          </div>
        </div>

        {/* Account Number Field */}
        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor="accountNumber">
            Account Number
          </label>
          <input
            id="accountNumber"
            type="text"
            placeholder="e.g. 12345678"
            className={`${styles.input} ${errors.accountNumber ? styles.inputError : ""}`}
            {...register("accountNumber")}
          />
          {errors.accountNumber && (
            <span className={styles.errorMessage}>
              {errors.accountNumber.message}
            </span>
          )}
        </div>

        {/* SS Number Field */}
        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor="ssNumber">
            SS Number
          </label>
          <input
            id="ssNumber"
            type="text"
            placeholder="e.g. 123-45-6789"
            className={`${styles.input} ${errors.ssNumber ? styles.inputError : ""}`}
            {...register("ssNumber")}
          />
          {errors.ssNumber && (
            <span className={styles.errorMessage}>
              {errors.ssNumber.message}
            </span>
          )}
        </div>

        <button
          type="submit"
          className={styles.submitBtn}
          disabled={isSubmitting}
        >
          {isSubmitting ? "Submitting..." : "Submit Application"}
        </button>
      </form>
    </div>
  );
};
