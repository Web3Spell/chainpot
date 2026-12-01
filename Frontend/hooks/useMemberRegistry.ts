import { useReadContract } from "wagmi";
import { contractCall, useContractAction } from "./useContractAction";
import { CONTRACT_CONFIG } from "../config/hooksConf";

const registryConfig = {
  address: CONTRACT_CONFIG.addresses.memberRegistry as `0x${string}`,
  abi: CONTRACT_CONFIG.abis.memberRegistry,
};

export function useIsRegistered(user: `0x${string}` | undefined) {
  return useReadContract({
    ...registryConfig,
    functionName: "isRegistered",
    args: user ? [user] : undefined,
    query: { enabled: !!user },
  });
}

export function useIsBlacklisted(user: `0x${string}` | undefined) {
  return useReadContract({
    ...registryConfig,
    functionName: "isBlacklisted",
    args: user ? [user] : undefined,
    query: { enabled: !!user },
  });
}

export function useCanJoin(user: `0x${string}` | undefined) {
  return useReadContract({
    ...registryConfig,
    functionName: "canJoin",
    args: user ? [user] : undefined,
    query: { enabled: !!user },
  });
}

export function useCanCreate(user: `0x${string}` | undefined) {
  return useReadContract({
    ...registryConfig,
    functionName: "canCreate",
    args: user ? [user] : undefined,
    query: { enabled: !!user },
  });
}

export function useGetMemberProfile(user: `0x${string}` | undefined) {
  return useReadContract({
    ...registryConfig,
    functionName: "getMemberProfile",
    args: user ? [user] : undefined,
    query: { enabled: !!user },
  });
}

export function useGetCreatorProfile(user: `0x${string}` | undefined) {
  return useReadContract({
    ...registryConfig,
    functionName: "getCreatorProfile",
    args: user ? [user] : undefined,
    query: { enabled: !!user },
  });
}

export function useGetReputationScore(user: `0x${string}` | undefined) {
  return useReadContract({
    ...registryConfig,
    functionName: "getReputationScore",
    args: user ? [user] : undefined,
    query: { enabled: !!user },
  });
}

export function useGetTotalMembers() {
  return useReadContract({
    ...registryConfig,
    functionName: "getTotalMembers",
  });
}

export function useRegisterMember() {
  const action = useContractAction();
  const registerMember = () => action.write({ ...registryConfig, functionName: "registerMember", args: [] });
  return { ...action, registerMember };
}

/** registerMember as a batch step (first-time users join/create and register in one action). */
export function registerMemberCall() {
  return contractCall({ ...registryConfig, functionName: "registerMember", args: [] });
}

/** Missed payments recorded against this address across all circles (2 = blocked from new circles). */
export function useDefaultCount(user: `0x${string}` | undefined) {
  return useReadContract({
    ...registryConfig,
    functionName: "defaultCount",
    args: user ? [user] : undefined,
    query: { enabled: !!user },
  });
}
