const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Dependencies must resolve authenticated identity and authoritative ownership server-side.
export function createOwnerScopedStorage({storage,verifyUser,ownsArtifact}){
 if(!storage||!["read","latest","initialize","compareAndSwap"].every(k=>typeof storage[k]==="function")||typeof verifyUser!=="function"||typeof ownsArtifact!=="function")throw new TypeError("Missing ownership dependencies");
 async function authorize(authorization,artifactId){
  if(typeof artifactId!=="string"||!uuid.test(artifactId))throw new TypeError("Invalid artifact identity");
  const user=await verifyUser(authorization);
  if(!user||typeof user.userId!=="string"||!uuid.test(user.userId)||await ownsArtifact({userId:user.userId.toLowerCase(),artifactId:artifactId.toLowerCase()})!==true){
   const error=new Error("Application access denied");error.statusCode=403;throw error;
  }
 }
 return {
  async latest({authorization,artifactId}){await authorize(authorization,artifactId);return storage.latest(artifactId);},
  async read({authorization,artifactId,revision}){await authorize(authorization,artifactId);return storage.read(artifactId,revision);},
  async initialize({authorization,snapshot}){const copy=structuredClone(snapshot);await authorize(authorization,copy?.artifactId);return storage.initialize(copy);},
  async compareAndSwap({authorization,transition}){const copy=structuredClone(transition);await authorize(authorization,copy?.artifactId);return storage.compareAndSwap(copy);}
 };
}
