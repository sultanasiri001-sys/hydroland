/** Versioned display contracts from the existing API and web source; no runtime API-server import. */
export const agentSourceSpecs: Record<number, Record<string, {metrics: string[]; gap: string}>> = {
  "2": {
    "HR": {
      "metrics": [
        "candidates",
        "employments",
        "activeEmployments",
        "pendingLeaves"
      ],
      "gap": "OFFICIAL_WORKFORCE_VALIDATION"
    },
    "TRAINING": {
      "metrics": [
        "courseOffers",
        "activeEnrollments",
        "completedTrainingRecords",
        "certificateRecommendations"
      ],
      "gap": "TRAINING_AUTHORITY_VERIFICATION"
    },
    "MARINE_OPERATIONS": {
      "metrics": [
        "trips",
        "openTrips",
        "tripBookings",
        "crewAssignments"
      ],
      "gap": "TRIP_RELEASE_RETURN_EVIDENCE"
    },
    "INVENTORY_LOGISTICS": {
      "metrics": [],
      "gap": "WAREHOUSE_PROCUREMENT_REGISTRY"
    },
    "FINANCE": {
      "metrics": [
        "activeFinanceAccounts",
        "pendingFinanceEntries",
        "postedFinanceEntries"
      ],
      "gap": "FINANCIAL_RECONCILIATION_CLOSE"
    },
    "SAFETY_COMPLIANCE_RISK": {
      "metrics": [
        "safetyChecklists",
        "pendingSafetyDecisions",
        "unresolvedTripIncidents"
      ],
      "gap": "RISK_CAPA_EFFECTIVENESS"
    },
    "CUSTOMER_EXPERIENCE": {
      "metrics": [
        "customerCases",
        "openCustomerCases",
        "waitingCustomerCases",
        "closedCustomerCases"
      ],
      "gap": "CUSTOMER_OUTCOME_CONFIRMATION"
    },
    "MARKETING_GROWTH": {
      "metrics": [],
      "gap": "CAMPAIGN_PUBLICATION_ANALYTICS"
    },
    "TECHNOLOGY_CYBERSECURITY": {
      "metrics": [
        "queuedOwnerTasks",
        "runningOwnerTasks",
        "failedOwnerTasks",
        "enabledAgents"
      ],
      "gap": "SECURITY_INCIDENT_RECOVERY_EVIDENCE"
    },
    "FACILITIES_ASSETS_MAINTENANCE": {
      "metrics": [],
      "gap": "UNIFIED_ASSET_WORK_ORDERS"
    },
    "ADMIN_AFFAIRS_RECORDS": {
      "metrics": [
        "administrativeRecords",
        "pendingRoutings",
        "meetings"
      ],
      "gap": "DELIVERY_RETENTION_DISPOSAL_EVIDENCE"
    },
    "EXECUTIVE_GOVERNANCE": {
      "metrics": [
        "activeDepartments",
        "assessmentRevisions",
        "pendingOfficeTasks"
      ],
      "gap": "EXECUTIVE_DECISION_EXECUTION_EVIDENCE"
    },
    "RND_MARKET_INTELLIGENCE": {
      "metrics": [
        "researchInitiatives",
        "researchReviews"
      ],
      "gap": "EXPERIMENT_MARKET_EVIDENCE"
    },
    "LEGAL_CONTRACTS_INSURANCE": {
      "metrics": [
        "employmentContractVersions",
        "draftEmploymentContractVersions"
      ],
      "gap": "COMMERCIAL_INSURANCE_CLAIMS_REGISTRY"
    }
  },
  "3": {
    "HR": {
      "metrics": [
        "candidates",
        "employments",
        "activeEmployments",
        "pendingLeaves"
      ],
      "gap": "OFFICIAL_WORKFORCE_VALIDATION"
    },
    "TRAINING": {
      "metrics": [
        "courseOffers",
        "activeEnrollments",
        "completedTrainingRecords",
        "certificateRecommendations"
      ],
      "gap": "TRAINING_AUTHORITY_VERIFICATION"
    },
    "MARINE_OPERATIONS": {
      "metrics": [
        "trips",
        "openTrips",
        "tripBookings",
        "crewAssignments"
      ],
      "gap": "TRIP_RELEASE_RETURN_EVIDENCE"
    },
    "INVENTORY_LOGISTICS": {
      "metrics": [
        "storeGoodsProducts",
        "activeStoreGoodsProducts",
        "draftStoreGoodsProducts",
        "unavailableActiveStoreGoodsProducts",
        "negativeStockStoreGoodsProducts"
      ],
      "gap": "WAREHOUSE_PROCUREMENT_REGISTRY"
    },
    "FINANCE": {
      "metrics": [
        "activeFinanceAccounts",
        "pendingFinanceEntries",
        "postedFinanceEntries"
      ],
      "gap": "FINANCIAL_RECONCILIATION_CLOSE"
    },
    "SAFETY_COMPLIANCE_RISK": {
      "metrics": [
        "safetyChecklists",
        "pendingSafetyDecisions",
        "unresolvedTripIncidents"
      ],
      "gap": "RISK_CAPA_EFFECTIVENESS"
    },
    "CUSTOMER_EXPERIENCE": {
      "metrics": [
        "customerCases",
        "openCustomerCases",
        "waitingCustomerCases",
        "closedCustomerCases"
      ],
      "gap": "CUSTOMER_OUTCOME_CONFIRMATION"
    },
    "MARKETING_GROWTH": {
      "metrics": [],
      "gap": "CAMPAIGN_PUBLICATION_ANALYTICS"
    },
    "TECHNOLOGY_CYBERSECURITY": {
      "metrics": [
        "queuedOwnerTasks",
        "runningOwnerTasks",
        "failedOwnerTasks",
        "enabledAgents"
      ],
      "gap": "SECURITY_INCIDENT_RECOVERY_EVIDENCE"
    },
    "FACILITIES_ASSETS_MAINTENANCE": {
      "metrics": [
        "marineAssets",
        "activeMarineAssets",
        "marineMaintenanceRecords",
        "openMarineMaintenanceRecords",
        "recordedCompletedMarineMaintenanceRecords"
      ],
      "gap": "UNIFIED_ASSET_WORK_ORDERS"
    },
    "ADMIN_AFFAIRS_RECORDS": {
      "metrics": [
        "administrativeRecords",
        "pendingRoutings",
        "meetings"
      ],
      "gap": "DELIVERY_RETENTION_DISPOSAL_EVIDENCE"
    },
    "EXECUTIVE_GOVERNANCE": {
      "metrics": [
        "activeDepartments",
        "assessmentRevisions",
        "pendingOfficeTasks"
      ],
      "gap": "EXECUTIVE_DECISION_EXECUTION_EVIDENCE"
    },
    "RND_MARKET_INTELLIGENCE": {
      "metrics": [
        "researchInitiatives",
        "researchReviews"
      ],
      "gap": "EXPERIMENT_MARKET_EVIDENCE"
    },
    "LEGAL_CONTRACTS_INSURANCE": {
      "metrics": [
        "employmentContractVersions",
        "draftEmploymentContractVersions"
      ],
      "gap": "COMMERCIAL_INSURANCE_CLAIMS_REGISTRY"
    }
  },
  "4": {
    "HR": {
      "metrics": [
        "candidates",
        "employments",
        "activeEmployments",
        "pendingLeaves"
      ],
      "gap": "OFFICIAL_WORKFORCE_VALIDATION"
    },
    "TRAINING": {
      "metrics": [
        "courseOffers",
        "activeEnrollments",
        "completedTrainingRecords",
        "certificateRecommendations"
      ],
      "gap": "TRAINING_AUTHORITY_VERIFICATION"
    },
    "MARINE_OPERATIONS": {
      "metrics": [
        "trips",
        "openTrips",
        "tripBookings",
        "crewAssignments"
      ],
      "gap": "TRIP_RELEASE_RETURN_EVIDENCE"
    },
    "INVENTORY_LOGISTICS": {
      "metrics": [
        "storeGoodsProducts",
        "activeStoreGoodsProducts",
        "draftStoreGoodsProducts",
        "unavailableActiveStoreGoodsProducts",
        "negativeStockStoreGoodsProducts"
      ],
      "gap": "WAREHOUSE_PROCUREMENT_REGISTRY"
    },
    "FINANCE": {
      "metrics": [
        "activeFinanceAccounts",
        "pendingFinanceEntries",
        "postedFinanceEntries"
      ],
      "gap": "FINANCIAL_RECONCILIATION_CLOSE"
    },
    "SAFETY_COMPLIANCE_RISK": {
      "metrics": [
        "safetyChecklists",
        "pendingSafetyDecisions",
        "unresolvedTripIncidents"
      ],
      "gap": "RISK_CAPA_EFFECTIVENESS"
    },
    "CUSTOMER_EXPERIENCE": {
      "metrics": [
        "customerCases",
        "openCustomerCases",
        "waitingCustomerCases",
        "closedCustomerCases"
      ],
      "gap": "CUSTOMER_OUTCOME_CONFIRMATION"
    },
    "MARKETING_GROWTH": {
      "metrics": [
        "marketingCampaignDrafts",
        "openMarketingCampaignDrafts",
        "archivedMarketingCampaignDrafts"
      ],
      "gap": "CAMPAIGN_PUBLICATION_ANALYTICS"
    },
    "TECHNOLOGY_CYBERSECURITY": {
      "metrics": [
        "queuedOwnerTasks",
        "runningOwnerTasks",
        "failedOwnerTasks",
        "enabledAgents"
      ],
      "gap": "SECURITY_INCIDENT_RECOVERY_EVIDENCE"
    },
    "FACILITIES_ASSETS_MAINTENANCE": {
      "metrics": [
        "marineAssets",
        "activeMarineAssets",
        "marineMaintenanceRecords",
        "openMarineMaintenanceRecords",
        "recordedCompletedMarineMaintenanceRecords"
      ],
      "gap": "UNIFIED_ASSET_WORK_ORDERS"
    },
    "ADMIN_AFFAIRS_RECORDS": {
      "metrics": [
        "administrativeRecords",
        "pendingRoutings",
        "meetings"
      ],
      "gap": "DELIVERY_RETENTION_DISPOSAL_EVIDENCE"
    },
    "EXECUTIVE_GOVERNANCE": {
      "metrics": [
        "activeDepartments",
        "assessmentRevisions",
        "pendingOfficeTasks"
      ],
      "gap": "EXECUTIVE_DECISION_EXECUTION_EVIDENCE"
    },
    "RND_MARKET_INTELLIGENCE": {
      "metrics": [
        "researchInitiatives",
        "researchReviews"
      ],
      "gap": "EXPERIMENT_MARKET_EVIDENCE"
    },
    "LEGAL_CONTRACTS_INSURANCE": {
      "metrics": [
        "employmentContractVersions",
        "draftEmploymentContractVersions"
      ],
      "gap": "COMMERCIAL_INSURANCE_CLAIMS_REGISTRY"
    }
  },
  "5": {
    "HR": {
      "metrics": [
        "candidates",
        "employments",
        "activeEmployments",
        "pendingLeaves"
      ],
      "gap": "OFFICIAL_WORKFORCE_VALIDATION"
    },
    "TRAINING": {
      "metrics": [
        "courseOffers",
        "activeEnrollments",
        "completedTrainingRecords",
        "certificateRecommendations"
      ],
      "gap": "TRAINING_AUTHORITY_VERIFICATION"
    },
    "MARINE_OPERATIONS": {
      "metrics": [
        "trips",
        "openTrips",
        "tripBookings",
        "crewAssignments"
      ],
      "gap": "TRIP_RELEASE_RETURN_EVIDENCE"
    },
    "INVENTORY_LOGISTICS": {
      "metrics": [
        "storeGoodsProducts",
        "activeStoreGoodsProducts",
        "draftStoreGoodsProducts",
        "unavailableActiveStoreGoodsProducts",
        "negativeStockStoreGoodsProducts",
        "warehouseLocations",
        "recordedWarehouseLocations",
        "archivedWarehouseLocations"
      ],
      "gap": "WAREHOUSE_BALANCES_MOVEMENTS_PROCUREMENT_REGISTRY"
    },
    "FINANCE": {
      "metrics": [
        "activeFinanceAccounts",
        "pendingFinanceEntries",
        "postedFinanceEntries"
      ],
      "gap": "FINANCIAL_RECONCILIATION_CLOSE"
    },
    "SAFETY_COMPLIANCE_RISK": {
      "metrics": [
        "safetyChecklists",
        "pendingSafetyDecisions",
        "unresolvedTripIncidents"
      ],
      "gap": "RISK_CAPA_EFFECTIVENESS"
    },
    "CUSTOMER_EXPERIENCE": {
      "metrics": [
        "customerCases",
        "openCustomerCases",
        "waitingCustomerCases",
        "closedCustomerCases"
      ],
      "gap": "CUSTOMER_OUTCOME_CONFIRMATION"
    },
    "MARKETING_GROWTH": {
      "metrics": [
        "marketingCampaignDrafts",
        "openMarketingCampaignDrafts",
        "archivedMarketingCampaignDrafts"
      ],
      "gap": "CAMPAIGN_PUBLICATION_ANALYTICS"
    },
    "TECHNOLOGY_CYBERSECURITY": {
      "metrics": [
        "queuedOwnerTasks",
        "runningOwnerTasks",
        "failedOwnerTasks",
        "enabledAgents"
      ],
      "gap": "SECURITY_INCIDENT_RECOVERY_EVIDENCE"
    },
    "FACILITIES_ASSETS_MAINTENANCE": {
      "metrics": [
        "marineAssets",
        "activeMarineAssets",
        "marineMaintenanceRecords",
        "openMarineMaintenanceRecords",
        "recordedCompletedMarineMaintenanceRecords"
      ],
      "gap": "UNIFIED_ASSET_WORK_ORDERS"
    },
    "ADMIN_AFFAIRS_RECORDS": {
      "metrics": [
        "administrativeRecords",
        "pendingRoutings",
        "meetings"
      ],
      "gap": "DELIVERY_RETENTION_DISPOSAL_EVIDENCE"
    },
    "EXECUTIVE_GOVERNANCE": {
      "metrics": [
        "activeDepartments",
        "assessmentRevisions",
        "pendingOfficeTasks"
      ],
      "gap": "EXECUTIVE_DECISION_EXECUTION_EVIDENCE"
    },
    "RND_MARKET_INTELLIGENCE": {
      "metrics": [
        "researchInitiatives",
        "researchReviews"
      ],
      "gap": "EXPERIMENT_MARKET_EVIDENCE"
    },
    "LEGAL_CONTRACTS_INSURANCE": {
      "metrics": [
        "employmentContractVersions",
        "draftEmploymentContractVersions"
      ],
      "gap": "COMMERCIAL_INSURANCE_CLAIMS_REGISTRY"
    }
  },
  "6": {
    "HR": {
      "metrics": [
        "candidates",
        "employments",
        "activeEmployments",
        "pendingLeaves"
      ],
      "gap": "OFFICIAL_WORKFORCE_VALIDATION"
    },
    "TRAINING": {
      "metrics": [
        "courseOffers",
        "activeEnrollments",
        "completedTrainingRecords",
        "certificateRecommendations"
      ],
      "gap": "TRAINING_AUTHORITY_VERIFICATION"
    },
    "MARINE_OPERATIONS": {
      "metrics": [
        "trips",
        "openTrips",
        "tripBookings",
        "crewAssignments"
      ],
      "gap": "TRIP_RELEASE_RETURN_EVIDENCE"
    },
    "INVENTORY_LOGISTICS": {
      "metrics": [
        "storeGoodsProducts",
        "activeStoreGoodsProducts",
        "draftStoreGoodsProducts",
        "unavailableActiveStoreGoodsProducts",
        "negativeStockStoreGoodsProducts",
        "warehouseLocations",
        "recordedWarehouseLocations",
        "archivedWarehouseLocations",
        "recordedWarehouseBalanceEvidence",
        "recordedWarehouseMovementEvidence",
        "recordedProcurementEvidence"
      ],
      "gap": "WAREHOUSE_OPERATIONAL_EVIDENCE_VERIFICATION"
    },
    "FINANCE": {
      "metrics": [
        "activeFinanceAccounts",
        "pendingFinanceEntries",
        "postedFinanceEntries",
        "settlementImports",
        "approvedSettlementImports",
        "settlementImportsWithMismatches",
        "periodCloseSubmissions",
        "recordedClosedPeriodSubmissions",
        "shiftCloseSubmissions",
        "approvedShiftCloseSubmissions"
      ],
      "gap": "FINANCIAL_RECONCILIATION_CLOSE"
    },
    "SAFETY_COMPLIANCE_RISK": {
      "metrics": [
        "safetyChecklists",
        "pendingSafetyDecisions",
        "unresolvedTripIncidents"
      ],
      "gap": "RISK_CAPA_EFFECTIVENESS"
    },
    "CUSTOMER_EXPERIENCE": {
      "metrics": [
        "customerCases",
        "openCustomerCases",
        "waitingCustomerCases",
        "closedCustomerCases"
      ],
      "gap": "CUSTOMER_OUTCOME_CONFIRMATION"
    },
    "MARKETING_GROWTH": {
      "metrics": [
        "marketingCampaignDrafts",
        "openMarketingCampaignDrafts",
        "archivedMarketingCampaignDrafts",
        "recordedPublicationEvidence",
        "recordedAnalyticsEvidence"
      ],
      "gap": "CAMPAIGN_PUBLICATION_ANALYTICS"
    },
    "TECHNOLOGY_CYBERSECURITY": {
      "metrics": [
        "queuedOwnerTasks",
        "runningOwnerTasks",
        "failedOwnerTasks",
        "enabledAgents"
      ],
      "gap": "SECURITY_INCIDENT_RECOVERY_EVIDENCE"
    },
    "FACILITIES_ASSETS_MAINTENANCE": {
      "metrics": [
        "marineAssets",
        "activeMarineAssets",
        "marineMaintenanceRecords",
        "openMarineMaintenanceRecords",
        "recordedCompletedMarineMaintenanceRecords"
      ],
      "gap": "UNIFIED_ASSET_WORK_ORDERS"
    },
    "ADMIN_AFFAIRS_RECORDS": {
      "metrics": [
        "administrativeRecords",
        "pendingRoutings",
        "meetings",
        "recordedDeliveryEvidence",
        "recordedRetentionEvidence",
        "recordedDisposalEvidence"
      ],
      "gap": "DELIVERY_RETENTION_DISPOSAL_EVIDENCE"
    },
    "EXECUTIVE_GOVERNANCE": {
      "metrics": [
        "activeDepartments",
        "assessmentRevisions",
        "pendingOfficeTasks"
      ],
      "gap": "EXECUTIVE_DECISION_EXECUTION_EVIDENCE"
    },
    "RND_MARKET_INTELLIGENCE": {
      "metrics": [
        "researchInitiatives",
        "researchReviews"
      ],
      "gap": "EXPERIMENT_MARKET_EVIDENCE"
    },
    "LEGAL_CONTRACTS_INSURANCE": {
      "metrics": [
        "employmentContractVersions",
        "draftEmploymentContractVersions"
      ],
      "gap": "COMMERCIAL_INSURANCE_CLAIMS_REGISTRY"
    }
  },
  "7": {
    "HR": {
      "metrics": [
        "candidates",
        "employments",
        "activeEmployments",
        "pendingLeaves"
      ],
      "gap": "OFFICIAL_WORKFORCE_VALIDATION"
    },
    "TRAINING": {
      "metrics": [
        "courseOffers",
        "activeEnrollments",
        "completedTrainingRecords",
        "certificateRecommendations"
      ],
      "gap": "TRAINING_AUTHORITY_VERIFICATION"
    },
    "MARINE_OPERATIONS": {
      "metrics": [
        "trips",
        "openTrips",
        "tripBookings",
        "crewAssignments"
      ],
      "gap": "TRIP_RELEASE_RETURN_EVIDENCE"
    },
    "INVENTORY_LOGISTICS": {
      "metrics": [
        "storeGoodsProducts",
        "activeStoreGoodsProducts",
        "draftStoreGoodsProducts",
        "unavailableActiveStoreGoodsProducts",
        "negativeStockStoreGoodsProducts",
        "warehouseLocations",
        "recordedWarehouseLocations",
        "archivedWarehouseLocations",
        "recordedWarehouseBalanceEvidence",
        "recordedWarehouseMovementEvidence",
        "recordedProcurementEvidence"
      ],
      "gap": "WAREHOUSE_OPERATIONAL_EVIDENCE_VERIFICATION"
    },
    "FINANCE": {
      "metrics": [
        "activeFinanceAccounts",
        "pendingFinanceEntries",
        "postedFinanceEntries",
        "settlementImports",
        "approvedSettlementImports",
        "settlementImportsWithMismatches",
        "periodCloseSubmissions",
        "recordedClosedPeriodSubmissions",
        "shiftCloseSubmissions",
        "approvedShiftCloseSubmissions"
      ],
      "gap": "FINANCIAL_RECONCILIATION_CLOSE"
    },
    "SAFETY_COMPLIANCE_RISK": {
      "metrics": [
        "safetyChecklists",
        "pendingSafetyDecisions",
        "unresolvedTripIncidents"
      ],
      "gap": "RISK_CAPA_EFFECTIVENESS"
    },
    "CUSTOMER_EXPERIENCE": {
      "metrics": [
        "customerCases",
        "openCustomerCases",
        "waitingCustomerCases",
        "closedCustomerCases"
      ],
      "gap": "CUSTOMER_OUTCOME_CONFIRMATION"
    },
    "MARKETING_GROWTH": {
      "metrics": [
        "marketingCampaignDrafts",
        "openMarketingCampaignDrafts",
        "archivedMarketingCampaignDrafts",
        "recordedPublicationEvidence",
        "recordedAnalyticsEvidence"
      ],
      "gap": "CAMPAIGN_PUBLICATION_ANALYTICS"
    },
    "TECHNOLOGY_CYBERSECURITY": {
      "metrics": [
        "queuedOwnerTasks",
        "runningOwnerTasks",
        "failedOwnerTasks",
        "enabledAgents"
      ],
      "gap": "SECURITY_INCIDENT_RECOVERY_EVIDENCE"
    },
    "FACILITIES_ASSETS_MAINTENANCE": {
      "metrics": [
        "marineAssets",
        "activeMarineAssets",
        "marineMaintenanceRecords",
        "openMarineMaintenanceRecords",
        "recordedCompletedMarineMaintenanceRecords",
        "maintenanceWorkOrders",
        "openMaintenanceWorkOrders",
        "closedMaintenanceWorkOrders",
        "maintenancePreventivePlans",
        "maintenanceCommands",
        "maintenancePartUsageRecords",
        "linkedWarehousePartUsages",
        "inconsistentMaintenanceSources"
      ],
      "gap": "MAINTENANCE_EXECUTION_AND_INSPECTION_ACCEPTANCE"
    },
    "ADMIN_AFFAIRS_RECORDS": {
      "metrics": [
        "administrativeRecords",
        "pendingRoutings",
        "meetings",
        "recordedDeliveryEvidence",
        "recordedRetentionEvidence",
        "recordedDisposalEvidence"
      ],
      "gap": "DELIVERY_RETENTION_DISPOSAL_EVIDENCE"
    },
    "EXECUTIVE_GOVERNANCE": {
      "metrics": [
        "activeDepartments",
        "assessmentRevisions",
        "pendingOfficeTasks"
      ],
      "gap": "EXECUTIVE_DECISION_EXECUTION_EVIDENCE"
    },
    "RND_MARKET_INTELLIGENCE": {
      "metrics": [
        "researchInitiatives",
        "researchReviews"
      ],
      "gap": "EXPERIMENT_MARKET_EVIDENCE"
    },
    "LEGAL_CONTRACTS_INSURANCE": {
      "metrics": [
        "employmentContractVersions",
        "draftEmploymentContractVersions",
        "legalContractLifecycles",
        "openLegalContractLifecycles",
        "archivedLegalContractLifecycles",
        "legalContractLifecycleEvents",
        "legalContractSettlementReferences",
        "linkedPostedContractSettlements",
        "inconsistentLegalContractSources"
      ],
      "gap": "LEGAL_OPERATIONAL_ACCEPTANCE_AND_ISSUER_VERIFICATION"
    }
  }
};
export const agentDepartmentDirectors: Record<string,string> = {
  "HR": "HR_DIRECTOR",
  "TRAINING": "TRAINING_DIRECTOR",
  "MARINE_OPERATIONS": "MARINE_DIRECTOR",
  "INVENTORY_LOGISTICS": "INVENTORY",
  "FINANCE": "FINANCE_DIRECTOR",
  "SAFETY_COMPLIANCE_RISK": "SAFETY_DIRECTOR",
  "CUSTOMER_EXPERIENCE": "SUPPORT",
  "MARKETING_GROWTH": "MARKETING",
  "TECHNOLOGY_CYBERSECURITY": "CYBER_SECURITY",
  "FACILITIES_ASSETS_MAINTENANCE": "FACILITIES_DIRECTOR",
  "ADMIN_AFFAIRS_RECORDS": "ADMIN_DIRECTOR",
  "EXECUTIVE_GOVERNANCE": "GOVERNANCE_DIRECTOR",
  "RND_MARKET_INTELLIGENCE": "RESEARCH_DIRECTOR",
  "LEGAL_CONTRACTS_INSURANCE": "LEGAL_RISK"
};
export const agentDocumentCountKeys: string[] = ["templateTypes","activeTemplateTypes","templateConflicts","documents","drafts","pendingApproval","approved","signed","archived","inconsistentLinks"];
export const agentSourceLabels: Record<string,[string,string]> = {
  "templateTypes": [
    "أنواع القوالب المسجلة",
    "Registered template types"
  ],
  "activeTemplateTypes": [
    "أنواع القوالب النشطة",
    "Active template types"
  ],
  "templateConflicts": [
    "تعارضات القوالب",
    "Template conflicts"
  ],
  "documents": [
    "المستندات المسجلة بجميع حالاتها",
    "Registered documents in all statuses"
  ],
  "drafts": [
    "مسودات",
    "Drafts"
  ],
  "pendingApproval": [
    "بانتظار الاعتماد",
    "Awaiting approval"
  ],
  "approved": [
    "مستندات معتمدة",
    "Approved documents"
  ],
  "signed": [
    "مستندات موقعة",
    "Signed documents"
  ],
  "archived": [
    "مستندات مؤرشفة",
    "Archived documents"
  ],
  "inconsistentLinks": [
    "روابط مستندات غير متسقة",
    "Inconsistent document links"
  ],
  "legalContractLifecycles": [
    "سجلات متابعة العقود",
    "Recorded contract lifecycle records"
  ],
  "openLegalContractLifecycles": [
    "سجلات متابعة عقود مفتوحة",
    "Open contract lifecycle records"
  ],
  "archivedLegalContractLifecycles": [
    "سجلات متابعة عقود مؤرشفة",
    "Archived contract lifecycle records"
  ],
  "legalContractLifecycleEvents": [
    "أحداث متابعة العقود المسجلة",
    "Recorded contract lifecycle events"
  ],
  "legalContractSettlementReferences": [
    "مراجع تسويات العقود المسجلة",
    "Recorded contract settlement references"
  ],
  "linkedPostedContractSettlements": [
    "مراجع تسويات مرتبطة بقيود مرحلة",
    "Settlement references linked to posted entries"
  ],
  "inconsistentLegalContractSources": [
    "مصادر متابعة عقود تحتاج مراجعة",
    "Contract lifecycle sources requiring review"
  ],
  "maintenanceWorkOrders": [
    "أوامر الصيانة المسجلة",
    "Recorded maintenance work orders"
  ],
  "openMaintenanceWorkOrders": [
    "أوامر صيانة مفتوحة",
    "Open maintenance work orders"
  ],
  "closedMaintenanceWorkOrders": [
    "أوامر صيانة بحالة مقفلة",
    "Maintenance work orders recorded as closed"
  ],
  "maintenancePreventivePlans": [
    "خطط الصيانة الوقائية المسجلة",
    "Recorded preventive maintenance plans"
  ],
  "maintenanceCommands": [
    "إجراءات الصيانة المسجلة",
    "Recorded maintenance commands"
  ],
  "maintenancePartUsageRecords": [
    "سجلات ربط قطع الصيانة",
    "Recorded maintenance part usage links"
  ],
  "linkedWarehousePartUsages": [
    "روابط قطع مطابقة لصرف المستودع",
    "Part links matching warehouse issues"
  ],
  "inconsistentMaintenanceSources": [
    "مصادر صيانة تحتاج مراجعة",
    "Maintenance sources requiring review"
  ],
  "settlementImports": [
    "ملفات التسوية المسجلة",
    "Recorded reconciliation files"
  ],
  "approvedSettlementImports": [
    "ملفات تسوية بحالة معتمدة ووقت مراجعة",
    "Approved reconciliation files with a review time"
  ],
  "settlementImportsWithMismatches": [
    "ملفات تسوية ذات فروق مسجلة",
    "Reconciliation files with recorded differences"
  ],
  "periodCloseSubmissions": [
    "طلبات إقفال الفترات",
    "Period-close requests"
  ],
  "recordedClosedPeriodSubmissions": [
    "طلبات إقفال بحالة مقفلة ووقت إقفال",
    "Closed period requests with a closure time"
  ],
  "shiftCloseSubmissions": [
    "طلبات إقفال المناوبات",
    "Shift-close requests"
  ],
  "approvedShiftCloseSubmissions": [
    "طلبات إقفال مناوبات بحالة معتمدة ووقت مراجعة",
    "Approved shift-close requests with a review time"
  ],
  "recordedWarehouseBalanceEvidence": [
    "سجلات أدلة أرصدة مستودعات موثقة",
    "Documented warehouse balance evidence records"
  ],
  "recordedWarehouseMovementEvidence": [
    "سجلات أدلة استلام وصرف موثقة",
    "Documented receipt and issue evidence records"
  ],
  "recordedProcurementEvidence": [
    "سجلات أدلة مشتريات موثقة",
    "Documented procurement evidence records"
  ],
  "recordedDeliveryEvidence": [
    "سجلات أدلة تسليم موثقة",
    "Documented handover evidence records"
  ],
  "recordedRetentionEvidence": [
    "سجلات أدلة احتفاظ موثقة",
    "Documented retention evidence records"
  ],
  "recordedDisposalEvidence": [
    "سجلات أدلة إتلاف سابق موثقة",
    "Documented prior destruction evidence records"
  ],
  "recordedPublicationEvidence": [
    "سجلات أدلة نشر موثقة",
    "Documented publication evidence records"
  ],
  "recordedAnalyticsEvidence": [
    "سجلات أدلة تحليلات موثقة",
    "Documented analytics evidence records"
  ],
  "warehouseLocations": [
    "مواقع المستودعات المسجلة بجميع حالاتها",
    "Registered warehouse locations in all statuses"
  ],
  "recordedWarehouseLocations": [
    "مواقع مستودعات مسجلة غير مؤرشفة",
    "Registered warehouse locations not archived"
  ],
  "archivedWarehouseLocations": [
    "مواقع مستودعات مؤرشفة",
    "Archived warehouse locations"
  ],
  "marketingCampaignDrafts": [
    "مسودات الحملات المسجلة بجميع حالاتها",
    "Registered campaign drafts in all statuses"
  ],
  "openMarketingCampaignDrafts": [
    "مسودات حملات قابلة للتحرير",
    "Editable campaign drafts"
  ],
  "archivedMarketingCampaignDrafts": [
    "مسودات حملات مؤرشفة",
    "Archived campaign drafts"
  ],
  "storeGoodsProducts": [
    "منتجات المتجر المادية المسجلة",
    "Registered physical store products"
  ],
  "activeStoreGoodsProducts": [
    "منتجات المتجر المادية النشطة",
    "Active physical store products"
  ],
  "draftStoreGoodsProducts": [
    "منتجات المتجر المادية المسودة",
    "Draft physical store products"
  ],
  "unavailableActiveStoreGoodsProducts": [
    "منتجات مادية نشطة برصيد صفر أو أقل",
    "Active physical products with zero or lower balances"
  ],
  "negativeStockStoreGoodsProducts": [
    "منتجات مادية برصيد مسجل سالب",
    "Physical products with recorded negative balances"
  ],
  "marineAssets": [
    "الأصول البحرية المسجلة للجهة",
    "Organization's registered marine assets"
  ],
  "activeMarineAssets": [
    "الأصول البحرية النشطة",
    "Active marine assets"
  ],
  "marineMaintenanceRecords": [
    "سجلات صيانة الأصول البحرية",
    "Marine asset maintenance records"
  ],
  "openMarineMaintenanceRecords": [
    "سجلات صيانة بحرية بحالة مفتوحة",
    "Open marine maintenance records"
  ],
  "recordedCompletedMarineMaintenanceRecords": [
    "سجلات صيانة بحرية بحالة مكتملة ووقت إكمال",
    "Completed marine maintenance records with a completion time"
  ],
  "candidates": [
    "المرشحون المسجلون",
    "Registered candidates"
  ],
  "employments": [
    "سجلات التوظيف",
    "Employment records"
  ],
  "activeEmployments": [
    "التوظيف النشط",
    "Active employment"
  ],
  "pendingLeaves": [
    "طلبات الإجازة قيد المراجعة",
    "Leave requests under review"
  ],
  "courseOffers": [
    "عروض الدورات",
    "Course offerings"
  ],
  "activeEnrollments": [
    "الالتحاق النشط",
    "Active enrollments"
  ],
  "completedTrainingRecords": [
    "سجلات التدريب المكتملة",
    "Completed training records"
  ],
  "certificateRecommendations": [
    "توصيات الشهادات",
    "Certificate recommendations"
  ],
  "trips": [
    "الرحلات المسجلة",
    "Registered trips"
  ],
  "openTrips": [
    "الرحلات المفتوحة",
    "Open trips"
  ],
  "tripBookings": [
    "حجوزات رحلات الجهة",
    "Organization trip bookings"
  ],
  "crewAssignments": [
    "تكليفات الطاقم",
    "Crew assignments"
  ],
  "activeFinanceAccounts": [
    "الحسابات المالية النشطة",
    "Active financial accounts"
  ],
  "pendingFinanceEntries": [
    "قيود بانتظار الاعتماد",
    "Entries awaiting approval"
  ],
  "postedFinanceEntries": [
    "القيود المرحلة",
    "Posted entries"
  ],
  "safetyChecklists": [
    "قوائم السلامة",
    "Safety checklists"
  ],
  "pendingSafetyDecisions": [
    "قوائم تنتظر قرار السلامة",
    "Checklists awaiting a safety decision"
  ],
  "unresolvedTripIncidents": [
    "حوادث الرحلات غير المحلولة",
    "Unresolved trip incidents"
  ],
  "customerCases": [
    "حالات العملاء",
    "Customer cases"
  ],
  "openCustomerCases": [
    "الحالات المفتوحة أو المسندة",
    "Open or assigned cases"
  ],
  "waitingCustomerCases": [
    "بانتظار العميل",
    "Awaiting customer"
  ],
  "closedCustomerCases": [
    "الحالات المقفلة",
    "Closed cases"
  ],
  "queuedOwnerTasks": [
    "مهام المالك المنتظرة",
    "Queued owner tasks"
  ],
  "runningOwnerTasks": [
    "مهام المالك الجارية",
    "Running owner tasks"
  ],
  "failedOwnerTasks": [
    "مهام المالك المتعثرة",
    "Failed owner tasks"
  ],
  "enabledAgents": [
    "الوكلاء المفعّلون في المنصة",
    "Enabled platform agents"
  ],
  "administrativeRecords": [
    "المعاملات الإدارية",
    "Administrative transactions"
  ],
  "pendingRoutings": [
    "إحالات لم يُحسم قرارها",
    "Referrals awaiting a decision"
  ],
  "meetings": [
    "الاجتماعات المسجلة",
    "Recorded meetings"
  ],
  "activeDepartments": [
    "الإدارات المفعّلة",
    "Enabled departments"
  ],
  "assessmentRevisions": [
    "إصدارات تقييم الإدارات",
    "Department assessment versions"
  ],
  "pendingOfficeTasks": [
    "مراجعات المكتب المنتظرة أو الجارية",
    "Queued or running office reviews"
  ],
  "researchInitiatives": [
    "المبادرات البحثية",
    "Research initiatives"
  ],
  "researchReviews": [
    "المراجعات البحثية المسجلة",
    "Recorded research reviews"
  ],
  "employmentContractVersions": [
    "نسخ عقود العمل المسجلة",
    "Recorded employment contract versions"
  ],
  "draftEmploymentContractVersions": [
    "نسخ عقود العمل في حالة المسودة",
    "Draft employment contract versions"
  ],
  "LEGAL_OPERATIONAL_ACCEPTANCE_AND_ISSUER_VERIFICATION": [
    "القبول التشغيلي والتحقق من جهة الإصدار",
    "Operational acceptance and issuer verification"
  ],
  "MAINTENANCE_EXECUTION_AND_INSPECTION_ACCEPTANCE": [
    "قبول تنفيذ الصيانة والفحص الفعلي",
    "Acceptance of actual maintenance execution and inspection"
  ],
  "WAREHOUSE_OPERATIONAL_EVIDENCE_VERIFICATION": [
    "استكمال الوقائع والتحقق المستقل من أدلة أرصدة المستودعات والحركات والمشتريات",
    "Complete event records and independently verify warehouse balance, movement and procurement evidence"
  ],
  "WAREHOUSE_BALANCES_MOVEMENTS_PROCUREMENT_REGISTRY": [
    "ربط أرصدة المستودعات وحركات المخزون والمشتريات والموردين",
    "Link warehouse balances, stock movements, procurement and suppliers"
  ],
  "OFFICIAL_WORKFORCE_VALIDATION": [
    "التحقق الرسمي من بيانات العمل والأهلية",
    "Official verification of employment data and eligibility"
  ],
  "TRAINING_AUTHORITY_VERIFICATION": [
    "التحقق من جهة التدريب وإصدار الشهادة",
    "Verify the training body and certificate issuance"
  ],
  "TRIP_RELEASE_RETURN_EVIDENCE": [
    "أدلة تصريح الرحلة وتنفيذها والعودة",
    "Trip authorization, execution and return evidence"
  ],
  "WAREHOUSE_PROCUREMENT_REGISTRY": [
    "ربط سجل المستودعات والمشتريات والموردين",
    "Link warehouse, procurement and supplier registers"
  ],
  "FINANCIAL_RECONCILIATION_CLOSE": [
    "أدلة المطابقة المالية وإقفال الفترة",
    "Financial reconciliation and period-close evidence"
  ],
  "RISK_CAPA_EFFECTIVENESS": [
    "أدلة المخاطر والتحقق من فاعلية الإجراءات التصحيحية",
    "Risk evidence and corrective-action effectiveness verification"
  ],
  "CUSTOMER_OUTCOME_CONFIRMATION": [
    "دليل تحقق نتيجة معالجة العميل",
    "Evidence verifying the customer case outcome"
  ],
  "CAMPAIGN_PUBLICATION_ANALYTICS": [
    "ربط النشر الفعلي وتحليلات الحملات",
    "Link actual publication and campaign analytics"
  ],
  "SECURITY_INCIDENT_RECOVERY_EVIDENCE": [
    "أدلة الحوادث التقنية واختبارات التعافي",
    "Technical incident and recovery-test evidence"
  ],
  "UNIFIED_ASSET_WORK_ORDERS": [
    "ربط سجل الأصول الموحد وأوامر الصيانة",
    "Link the unified asset register and maintenance orders"
  ],
  "DELIVERY_RETENTION_DISPOSAL_EVIDENCE": [
    "أدلة التسليم والاحتفاظ والإتلاف",
    "Handover, retention and destruction evidence"
  ],
  "EXECUTIVE_DECISION_EXECUTION_EVIDENCE": [
    "أدلة تنفيذ القرارات التنفيذية",
    "Executive decision execution evidence"
  ],
  "EXPERIMENT_MARKET_EVIDENCE": [
    "أدلة التجربة والسوق والنتائج",
    "Experiment, market and outcome evidence"
  ],
  "COMMERCIAL_INSURANCE_CLAIMS_REGISTRY": [
    "ربط العقود التجارية والتأمين والمطالبات",
    "Link commercial contracts, insurance and claims"
  ]
};
